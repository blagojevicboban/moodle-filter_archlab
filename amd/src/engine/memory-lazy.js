// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Memory: page replacement, address translation by a page table, and a cache. Whole numbers only.
 * The PHP twin is qtype_archlab\local\engine\memory.
 *
 * @module     filter_archlab/engine/memory-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const TOOLS = ['paging', 'translate', 'cache'];
export const PAGING_ALGOS = ['fifo', 'lru', 'opt'];
export const CACHE_ALGOS = ['fifo', 'lru'];

const isPower = (n) => Number.isInteger(n) && n >= 1 && (n & (n - 1)) === 0; // eslint-disable-line no-bitwise
const range = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

const normalizePaging = (scene) => {
    const good = PAGING_ALGOS.includes(scene.algo) && range(scene.frames, 1, 8) && Array.isArray(scene.refs)
        && scene.refs.length >= 1 && scene.refs.length <= 40 && scene.refs.every((r) => range(r, 0, 99));
    return good ? {tool: 'paging', algo: scene.algo, frames: scene.frames, refs: scene.refs.slice()} : null;
};

const normalizeTranslate = (scene) => {
    const good = isPower(scene.pageSize) && range(scene.pageSize, 16, 4096) && Array.isArray(scene.table)
        && scene.table.length >= 1 && scene.table.length <= 16 && scene.table.every((f) => range(f, -1, 255))
        && range(scene.address, 0, 65535);
    return good ? {tool: 'translate', pageSize: scene.pageSize, table: scene.table.slice(), address: scene.address} : null;
};

const normalizeCache = (scene) => {
    const ways = scene.ways === undefined ? 1 : scene.ways;
    const algo = scene.algo === undefined ? 'lru' : scene.algo;
    const good = CACHE_ALGOS.includes(algo) && isPower(scene.lines) && range(scene.lines, 1, 64) && isPower(ways)
        && ways <= scene.lines && isPower(scene.block) && range(scene.block, 1, 64) && Array.isArray(scene.addresses)
        && scene.addresses.length >= 1 && scene.addresses.length <= 40 && scene.addresses.every((a) => range(a, 0, 4095));
    return good ? {tool: 'cache', algo, lines: scene.lines, ways, block: scene.block, addresses: scene.addresses.slice()} : null;
};

/**
 * The scenario in a safe form, or null when it is not acceptable.
 *
 * @param {Object} scene tool and the inputs of the tool
 * @returns {?Object}
 */
export const normalize = (scene) => {
    const make = {paging: normalizePaging, translate: normalizeTranslate, cache: normalizeCache}[scene && scene.tool];
    return make ? make(scene) : null;
};

/**
 * Page replacement. A fault fills the first empty frame, otherwise the frame of the victim: FIFO takes the page
 * loaded longest ago, LRU the page used longest ago, OPT the page whose next use is farthest (never: farthest of
 * all). A tie goes to the lower frame index.
 *
 * @param {Object} scene paging scenario
 * @returns {{rows: Object[], faults: number, frames: Array<?number>}}
 */
export const paging = (scene) => {
    const frames = new Array(scene.frames).fill(null);
    const loaded = new Array(scene.frames).fill(0);
    const used = new Array(scene.frames).fill(0);
    const rows = [];
    let faults = 0;
    scene.refs.forEach((page, t) => {
        let slot = frames.indexOf(page);
        const hit = slot >= 0;
        let evicted = null;
        if (!hit) {
            faults++;
            slot = frames.indexOf(null);
            if (slot < 0) {
                const score = (i) => {
                    if (scene.algo === 'fifo') {
                        return loaded[i];
                    }
                    if (scene.algo === 'lru') {
                        return used[i];
                    }
                    const next = scene.refs.indexOf(frames[i], t + 1);
                    return next < 0 ? -Infinity : -next;
                };
                slot = 0;
                frames.forEach((_, i) => {
                    if (score(i) < score(slot)) {
                        slot = i;
                    }
                });
                evicted = frames[slot];
            }
            frames[slot] = page;
            loaded[slot] = t + 1;
        }
        used[slot] = t + 1;
        rows.push({page, hit, evicted, frames: frames.slice()});
    });
    return {rows, faults, frames};
};

/**
 * Address translation: the page number and the offset of a logical address, and the frame of the page.
 *
 * @param {Object} scene translate scenario
 * @returns {{page: number, offset: number, frame: number, physical: ?number}} physical is null on a page fault
 */
export const translate = (scene) => {
    const page = Math.floor(scene.address / scene.pageSize);
    const offset = scene.address % scene.pageSize;
    const frame = page < scene.table.length ? scene.table[page] : -1;
    return {page, offset, frame, physical: frame < 0 ? null : frame * scene.pageSize + offset};
};

/**
 * A cache of lines grouped in sets of `ways` lines. The block of an address is the address divided by the block size,
 * its set the block modulo the number of sets. A miss fills an empty line of the set, otherwise it replaces the line
 * loaded longest ago (FIFO) or used longest ago (LRU), the lower line on a tie.
 *
 * @param {Object} scene cache scenario
 * @returns {{rows: Object[], hits: number, sets: number}}
 */
export const cache = (scene) => {
    const sets = scene.lines / scene.ways;
    const lines = Array.from({length: sets}, () => Array.from({length: scene.ways}, () => ({block: null, loaded: 0, used: 0})));
    const rows = [];
    let hits = 0;
    scene.addresses.forEach((address, t) => {
        const block = Math.floor(address / scene.block);
        const set = block % sets;
        const tag = Math.floor(block / sets);
        const ways = lines[set];
        let way = ways.findIndex((line) => line.block === block);
        const hit = way >= 0;
        if (hit) {
            hits++;
        } else {
            way = ways.findIndex((line) => line.block === null);
            if (way < 0) {
                const key = scene.algo === 'fifo' ? 'loaded' : 'used';
                way = 0;
                ways.forEach((line, i) => {
                    if (line[key] < ways[way][key]) {
                        way = i;
                    }
                });
            }
            ways[way].block = block;
            ways[way].loaded = t + 1;
        }
        ways[way].used = t + 1;
        rows.push({address, block, set, tag, hit});
    });
    return {rows, hits, sets};
};

/**
 * The right answers of a question about the memory.
 *
 * @param {Object} config scene
 * @returns {?Object} answer text by ask
 */
export const expected = (config) => {
    const scene = normalize(config.scene);
    if (!scene) {
        return null;
    }
    if (scene.tool === 'paging') {
        const run = paging(scene);
        return {faults: String(run.faults), frames: run.frames.map((f) => (f === null ? '-' : String(f))).join(',')};
    }
    if (scene.tool === 'translate') {
        const run = translate(scene);
        return {physical: run.physical === null ? 'fault' : String(run.physical)};
    }
    return {hits: String(cache(scene).hits)};
};

/**
 * Whether a typed answer is the right one: whole numbers in decimal, 0x hexadecimal or 0b binary; the frames as a list.
 *
 * @param {string} ask
 * @param {string} right
 * @param {*} typed
 * @returns {boolean}
 */
const same = (ask, right, typed) => {
    const text = typeof typed === 'string' ? typed.trim().toLowerCase() : '';
    if (ask === 'frames') {
        return text.split(/[\s,;]+/).filter((part) => part !== '').join(',') === right;
    }
    if (right === 'fault') {
        return text === 'fault';
    }
    const m = /^(?:(0x)([0-9a-f]{1,8})|(0b)([01]{1,32})|(\d{1,9}))$/.exec(text);
    if (!m) {
        return false;
    }
    let value = parseInt(m[5], 10);
    if (m[1]) {
        value = parseInt(m[2], 16);
    } else if (m[3]) {
        value = parseInt(m[4], 2);
    }
    return String(value) === right;
};

/**
 * Grade a response: one point for every ask of the tool.
 *
 * @param {Object} config
 * @param {Object} response faults, frames, physical or hits
 * @returns {{right: number, total: number}}
 */
export const check = (config, response) => {
    const want = expected(config);
    if (!want) {
        return {right: 0, total: 1};
    }
    const asks = Object.keys(want);
    return {right: asks.filter((ask) => same(ask, want[ask], response[ask])).length, total: asks.length};
};

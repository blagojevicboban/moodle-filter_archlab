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
 * Assembly of a computer. A build is the list of what was put in, in order. The PHP twin is
 * qtype_archlab\local\engine\build; docs/SEMANTICS.md has the rules.
 *
 * @module     filter_archlab/engine/build-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {CASES, PARTS, SUPPLIES, SLOTS, STAGES, TURNS, PURPOSES, DEVICES, socketKind} from './parts-lazy';

// Most entries of a build.
export const MAX_STEPS = 64;

// What every computer needs, in the order it is counted.
export const REQUIRED = ['standoffs', 'board', 'cpu', 'paste', 'cooler', 'ram', 'storage', 'psu', 'atx24', 'cpu8', 'front'];

// Percent of the draw a power supply must reach.
const RESERVE = 130;

const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const part = (id) => (own(PARTS, id) ? PARTS[id] : null);
const stageOf = (slot) => STAGES.findIndex((stage) => stage.includes(slot));
const inSlot = (build, slot) => {
    const entry = build.find((e) => e.slot === slot);
    return entry ? part(entry.part) || entry : null;
};

/**
 * The text form of a build: "part@slot" or "part@slot@turn", separated by commas.
 *
 * @param {Array<{part: string, slot: string, turn: number}>} build
 * @returns {string}
 */
export const serialize = (build) => build.map((e) => `${e.part}@${e.slot}${e.turn ? `@${e.turn}` : ''}`).join(',');

/**
 * Read the text form; entries that are not of the form are left out.
 *
 * @param {string} text
 * @returns {Array<{part: string, slot: string, turn: number}>}
 */
export const parse = (text) => String(text).split(',').slice(0, MAX_STEPS).map((item) => {
    const match = /^([a-z0-9_]{1,64})@([a-z0-9_]{1,32})(?:@([1-3]))?$/.exec(item.trim());
    return match ? {part: match[1], slot: match[2], turn: Number(match[3] || 0)} : null;
}).filter((entry) => entry !== null);

const caseOf = (config) => CASES[own(CASES, config.scene.case) ? config.scene.case : 'atx_mid'];

// Types and places that need the motherboard to be in.
const ON_BOARD = ['cpu', 'ram', 'm2', 'gpu', 'card', 'paste', 'atx24', 'cpu8', 'front'];

// Slots of the board that not every board has: the property of the board and how many it takes.
const OPTIONAL_SLOTS = {m2b: ['m2', 2], pcie1a: ['pcie1', 1], pcie1b: ['pcie1', 2]};

// Whether the thing itself is at hand and goes to that place.
const atHand = ({config, build, entry, item, slot}) => {
    if (build.length >= MAX_STEPS) {
        return 'toomany';
    }
    if (item) {
        const used = build.filter((e) => e.part === entry.part).length;
        if (used >= config.scene.stock.filter((id) => id === entry.part).length) {
            return 'stock';
        }
    } else if (!own(SUPPLIES, entry.part)) {
        return 'stock';
    }
    if (!(item ? SLOTS[item.type] : SUPPLIES[entry.part]).includes(slot)) {
        return 'place';
    }
    return build.some((e) => e.slot === slot) ? 'taken' : null;
};

// What has to be in before.
const prerequisite = ({build, type, slot}) => {
    if ((ON_BOARD.includes(type) || ON_BOARD.includes(slot) || slot.startsWith('data_')) && !inSlot(build, 'board')) {
        return 'noboard';
    }
    if ((slot === 'paste' || type === 'cooler') && !inSlot(build, 'cpu')) {
        return 'nocpu';
    }
    return slot === 'paste' && inSlot(build, 'cooler') ? 'covered' : null;
};

// Whether a part of each type goes with the board and the case.
const FITS = {
    board: ({item, box}) => (box.forms.includes(item.form) ? null : 'form'),
    cpu: ({item, board}) => (item.socket === board.socket ? null : 'socket'),
    cooler: ({item, board, box}) => {
        if (!item.sockets.includes(board.socket)) {
            return 'coolersocket';
        }
        return item.height > box.coolerMm ? 'coolerheight' : null;
    },
    ram: ({item, board, slot}) => {
        if (item.ram !== board.ram) {
            return 'ramtype';
        }
        return board.ramSlots === 2 && (slot === 'a1' || slot === 'b1') ? 'noslot' : null;
    },
    gpu: ({item, box}) => (item.length > box.gpuMm ? 'gpulength' : null),
};

// Shapes, sizes and the notch.
const fit = (context) => {
    const {board, type, slot, entry} = context;
    if (own(OPTIONAL_SLOTS, slot) && board[OPTIONAL_SLOTS[slot][0]] < OPTIONAL_SLOTS[slot][1]) {
        return 'noslot';
    }
    const reason = own(FITS, type) ? FITS[type](context) : null;
    if (reason) {
        return reason;
    }
    return own(TURNS, type) && (entry.turn || 0) !== 0 ? 'notch' : null;
};

// Cables need what they connect and a supply that has them.
const cable = ({build, slot}) => {
    const psu = inSlot(build, 'psu');
    if (slot.startsWith('gpupower')) {
        const gpu = inSlot(build, 'pcie16');
        if (!gpu || Number(slot.slice(-1)) > gpu.power) {
            return 'noconnector';
        }
        return !psu || build.filter((e) => e.slot.startsWith('gpupower')).length >= psu.pcie ? 'nopsuplug' : null;
    }
    const drive = /^(data|power)_(bay\d+)$/.exec(slot);
    if (drive && !inSlot(build, drive[2])) {
        return 'nodrive';
    }
    const powered = slot === 'atx24' || slot === 'cpu8' || (!!drive && drive[1] === 'power');
    return powered && !psu ? 'nopsu' : null;
};

// What guided assembly does not allow.
const guidance = ({config, build, slot}) => {
    const {constraints = {}} = config;
    if (constraints.mode === 'free') {
        return null;
    }
    if (slot === 'board' && !inSlot(build, 'standoffs')) {
        return 'nostandoffs';
    }
    return constraints.stepOrder && build.some((e) => stageOf(e.slot) > stageOf(slot)) ? 'order' : null;
};

/**
 * Why an entry cannot be added to a build, or null. These are the things that are physically impossible, and, in guided
 * assembly with checked order, a step back.
 *
 * @param {Object} config a valid build scenario
 * @param {Array} build the entries so far
 * @param {{part: string, slot: string, turn: number}} entry
 * @returns {string|null} reason code
 */
export const refusal = (config, build, entry) => {
    const item = part(entry.part);
    const context = {config, build, entry, item, slot: entry.slot, type: item ? item.type : null,
        board: inSlot(build, 'board'), box: caseOf(config)};
    for (const rule of [atHand, prerequisite, fit, cable, guidance]) {
        const reason = rule(context);
        if (reason) {
            return reason;
        }
    }
    return null;
};

/**
 * The entries of a build that can be made, in order; the others are dropped.
 *
 * @param {Object} config
 * @param {Array} entries
 * @returns {Array}
 */
export const replay = (config, entries) => entries.reduce((build, entry) => {
    if (!refusal(config, build, entry)) {
        build.push(entry);
    }
    return build;
}, []);

/**
 * Take one entry out, together with everything that cannot stay without it. The order of the others is kept.
 *
 * @param {Object} config
 * @param {Array} build
 * @param {number} index
 * @returns {Array}
 */
export const remove = (config, build, index) => replay(config, build.filter((e, i) => i !== index));

// The codes of the tests that are true.
const failed = (tests) => Object.keys(tests).filter((code) => tests[code]);

/**
 * What makes the computer fail to work or work badly.
 *
 * @param {Function} of parts in the build by type
 * @param {string[]} slots places that are taken
 * @param {number} draw watts
 * @returns {string[]}
 */
const faults = (of, slots, draw) => {
    const [cpu] = of('cpu');
    const [cooler] = of('cooler');
    const [psu] = of('psu');
    const [gpu] = of('gpu');
    const sticks = of('ram').length;
    const ram = ['a1', 'a2', 'b1', 'b2'].filter((s) => slots.includes(s)).join();
    const plugs = gpu ? [1, 2].slice(0, gpu.power) : [];
    return failed({
        cooling: cpu && cooler && cooler.rating < cpu.draw,
        power: psu && psu.watts * 100 < draw * RESERVE,
        novideo: cpu && !cpu.graphics && !gpu,
        gpupower: plugs.some((n) => !slots.includes(`gpupower${n}`)),
        drivecables: ['bay25', 'bay35', 'bay525'].filter((s) => slots.includes(s))
            .some((s) => !slots.includes(`data_${s}`) || !slots.includes(`power_${s}`)),
        channels: (sticks === 1 && ram !== 'a2') || (sticks === 2 && ram !== 'a2,b2'),
    });
};

/**
 * The sockets that work: the video outputs of the board only with a processor that has graphics.
 *
 * @param {Function} of parts in the build by type
 * @returns {string[]}
 */
const usablePorts = (of) => {
    const video = ['hdmi', 'dp', 'vga'];
    const [cpu] = of('cpu');
    const onBoard = of('board').flatMap((p) => p.ports)
        .filter((name) => (cpu && cpu.graphics) || !video.includes(name));
    return onBoard.concat(of('gpu').flatMap((p) => p.ports));
};

/**
 * What the customer asked for and does not get.
 *
 * @param {Object} spec
 * @param {Function} of parts in the build by type
 * @param {Object[]} items every part in the build
 * @returns {string[]}
 */
const unmetNeeds = (spec, of, items) => {
    const need = spec.purpose && own(PURPOSES, spec.purpose) ? PURPOSES[spec.purpose] : {};
    const has = items.flatMap((p) => p.has || []);
    const ports = usablePorts(of);
    return failed({
        ramsize: of('ram').reduce((sum, p) => sum + p.gb, 0) < (need.ramGb || 0),
        needgpu: need.gpu && !of('gpu').length,
        needssd: need.ssd && !of('m2').length && !of('ssd25').length,
        needhdd: need.hdd && !of('hdd35').length,
        musthave: (spec.mustHave || []).some((name) => !has.includes(name)),
        ports: (spec.ports || []).some((name) => !ports.includes(name)),
    });
};

// Whether some entry belongs to an earlier stage than one before it.
const steppedBack = (build) => build.some((e, i) => build.slice(0, i).some((before) => stageOf(before.slot) > stageOf(e.slot)));

/**
 * Everything that is judged in a finished or unfinished build.
 *
 * @param {Object} config a valid build scenario
 * @param {Array} entries
 * @returns {{missing: string[], problems: string[], price: number, draw: number, right: number, total: number}}
 */
export const check = (config, entries) => {
    const {spec = {}, constraints = {}} = config;
    const build = replay(config, entries);
    const slots = build.map((e) => e.slot);
    const items = build.map((e) => part(e.part)).filter((p) => p);
    const of = (type) => items.filter((p) => p.type === type);
    const present = {
        ram: of('ram').length > 0,
        storage: of('m2').length + of('ssd25').length + of('hdd35').length > 0,
    };
    const missing = REQUIRED.filter((name) => !(own(present, name) ? present[name] : slots.includes(name)));
    const price = items.reduce((sum, p) => sum + p.price, caseOf(config).price);
    const draw = items.reduce((sum, p) => sum + (p.draw || 0), 0);
    // Four verdicts: it works, the needs are met, the price is within the budget, the order was kept.
    const verdicts = [
        faults(of, slots, draw),
        unmetNeeds(spec, of, items),
        spec.budgetMinor === undefined || price <= spec.budgetMinor ? [] : ['budget'],
        // With checked order a step back counts against the build also in free assembly.
        constraints.stepOrder && steppedBack(build) ? ['order'] : [],
    ];
    return {
        missing,
        problems: verdicts.flat(),
        price,
        draw,
        right: REQUIRED.length - missing.length + (missing.length ? 0 : verdicts.filter((codes) => !codes.length).length),
        total: REQUIRED.length + verdicts.length,
    };
};

/**
 * The cables of the cabling exercise that are in a fitting socket.
 *
 * @param {string[]} devices
 * @param {Object} plugged socket of the back panel by device
 * @returns {{right: number, total: number, wrong: string[]}}
 */
export const checkPorts = (devices, plugged) => {
    const used = [];
    const wrong = devices.filter((device) => {
        const socket = plugged[device];
        const fits = !!socket && own(DEVICES, device) && DEVICES[device].includes(socketKind(socket))
            && !used.includes(socket);
        used.push(socket);
        return !fits;
    });
    return {right: devices.length - wrong.length, total: devices.length, wrong};
};

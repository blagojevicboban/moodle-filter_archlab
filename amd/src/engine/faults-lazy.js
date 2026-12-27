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
 * Faults of a computer and the ways of finding them: what the beeps, the voltages, the SMART table and the
 * temperatures show for each fault, and what swapping a part with a good one does. Pure data and integer arithmetic
 * without Moodle imports; the PHP twin in qtype_archlab reads the copy that tests/fixtures/make-diag-vectors.mjs writes.
 * The rules are in docs/SEMANTICS.md, part 9.
 *
 * @module     filter_archlab/engine/faults-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The parts that can be swapped with a good one. */
export const PARTS = ['psu', 'ram', 'gpu', 'cooler', 'disk', 'cable', 'battery', 'board'];

/** The measurements, each costs one step. */
export const TOOLS = ['beep', 'rails', 'smart', 'temps'];

/** Steps a swap costs. */
export const SWAP_COST = 2;

/** Most actions of a diagnosis. */
export const MAX_ACTIONS = 40;

/** Longest answer in characters. */
export const MAX_TEXT = 1000;

/** The voltages of a healthy power supply in millivolts, and the lowest and highest a computer works with. */
export const RAILS = {
    v33: {nominal: 3300, low: 3135, high: 3465},
    v5: {nominal: 5000, low: 4750, high: 5250},
    v12: {nominal: 12000, low: 11400, high: 12600},
};

/** What a healthy computer shows. */
export const HEALTHY = {
    beep: 'short1',
    post: '00',
    rails: {v33: 3300, v5: 5000, v12: 12000},
    smart: {available: true, realloc: 0, pending: 0, hours: 4200},
    temps: {cpu: 42, fan: 1400},
};

/**
 * The faults: the part that is bad, the symptom shown at the start, and what differs from a healthy computer.
 * Symptoms: nopower, noimage, restarts, shutdown, clicking, nodisk, datelost.
 * The names are the ids stored in exercises, shared with PHP.
 */
/* eslint-disable camelcase */
export const FAULTS = {
    psu_dead: {part: 'psu', symptom: 'nopower', beep: 'none', post: null, rails: {v33: 0, v5: 0, v12: 0}, temps: {cpu: 25, fan: 0}},
    psu_weak: {part: 'psu', symptom: 'restarts', rails: {v33: 3280, v5: 4900, v12: 10400}},
    ram_bad: {part: 'ram', symptom: 'noimage', beep: 'long3', post: 'C1'},
    gpu_dead: {part: 'gpu', symptom: 'noimage', beep: 'long1short2', post: 'D4'},
    cooler_fan: {part: 'cooler', symptom: 'shutdown', temps: {cpu: 97, fan: 0}},
    disk_failing: {part: 'disk', symptom: 'clicking', smart: {available: true, realloc: 240, pending: 18, hours: 31000}},
    disk_cable: {
        part: 'cable', symptom: 'nodisk', beep: 'short2', post: 'A2',
        smart: {available: false, realloc: 0, pending: 0, hours: 0},
    },
    battery_dead: {part: 'battery', symptom: 'datelost', beep: 'short3', post: 'F3'},
};
/* eslint-enable camelcase */

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

/**
 * What a measurement shows for a fault.
 *
 * @param {string} fault
 * @param {string} tool beep, rails, smart or temps
 * @returns {Object}
 */
export const measure = (fault, tool) => {
    const own = FAULTS[fault];
    if (tool === 'beep') {
        return {beep: has(own, 'beep') ? own.beep : HEALTHY.beep, post: has(own, 'post') ? own.post : HEALTHY.post};
    }
    return {...(has(own, tool) ? own[tool] : HEALTHY[tool])};
};

/**
 * Whether a voltage is within what a computer works with.
 *
 * @param {string} rail v33, v5 or v12
 * @param {number} millivolts
 * @returns {boolean}
 */
export const railOk = (rail, millivolts) => millivolts >= RAILS[rail].low && millivolts <= RAILS[rail].high;

/**
 * What a SMART table says of a disk: unknown when the disk does not answer, bad with reallocated or pending sectors
 * beyond a few, else good.
 *
 * @param {{available: boolean, realloc: number, pending: number}} smart
 * @returns {string} good, bad or unknown
 */
export const smartHealth = (smart) => {
    if (!smart.available) {
        return 'unknown';
    }
    return smart.realloc > 100 || smart.pending > 0 ? 'bad' : 'good';
};

/**
 * Whether a text is an action: a measurement or the swap of a part.
 *
 * @param {*} action
 * @returns {boolean}
 */
export const validAction = (action) => typeof action === 'string'
    && (TOOLS.includes(action) || (action.startsWith('swap:') && PARTS.includes(action.slice(5))));

/**
 * What an action costs, in steps.
 *
 * @param {string} action
 * @returns {number}
 */
export const cost = (action) => (action.startsWith('swap:') ? SWAP_COST : 1);

/**
 * What an action shows for a fault: a measurement as measure() does, a swap as whether it cured the fault.
 *
 * @param {string} fault
 * @param {string} action
 * @returns {Object}
 */
export const act = (fault, action) => {
    if (action.startsWith('swap:')) {
        return {fixed: FAULTS[fault].part === action.slice(5)};
    }
    return measure(fault, action);
};

/**
 * The answer as text.
 *
 * @param {string[]} actions
 * @param {string} diagnosis a part or an empty text
 * @returns {string}
 */
export const serialize = (actions, diagnosis) => JSON.stringify({a: actions, d: diagnosis});

/**
 * The answer of a text; null when it is not acceptable.
 *
 * @param {*} text
 * @returns {{actions: string[], diagnosis: string}|null}
 */
export const parse = (text) => {
    if (typeof text !== 'string' || text.length > MAX_TEXT) {
        return null;
    }
    let data;
    try {
        data = JSON.parse(text);
    } catch (e) {
        return null;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== 2
        || !Array.isArray(data.a) || data.a.length > MAX_ACTIONS || !data.a.every(validAction)
        || !(data.d === '' || PARTS.includes(data.d))) {
        return null;
    }
    return {actions: data.a, diagnosis: data.d};
};

/**
 * The steps of a list of actions.
 *
 * @param {string[]} actions
 * @returns {number}
 */
export const steps = (actions) => actions.reduce((sum, action) => sum + cost(action), 0);

/**
 * Mark an answer against a scenario: one for the right part, and one more when it took no more steps than allowed.
 *
 * @param {Object} config the scenario: scene.fault and spec.maxSteps
 * @param {{actions: string[], diagnosis: string}|null} answer
 * @returns {{right: number, total: number, steps: number}}
 */
export const check = (config, answer) => {
    const limit = config.spec && has(config.spec, 'maxSteps') ? config.spec.maxSteps : null;
    const total = limit === null ? 1 : 2;
    if (!answer) {
        return {right: 0, total, steps: 0};
    }
    const used = steps(answer.actions);
    const found = answer.diagnosis === FAULTS[config.scene.fault].part;
    return {right: found ? 1 + (limit !== null && used <= limit ? 1 : 0) : 0, total, steps: used};
};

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
 * The BIOS setup of a computer: the settings kept in the CMOS memory, what a machine refuses, and what the machine does
 * at the next start. Pure data and integer arithmetic without Moodle imports; the PHP twin in qtype_archlab does the
 * same. The rules are in docs/SEMANTICS.md, part 9.
 *
 * @module     filter_archlab/engine/bios-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The places a computer can start from. */
export const DEVICES = ['disk', 'usb', 'optical', 'network'];

/** The speeds of the fans. */
export const FANS = ['silent', 'normal', 'performance'];

/** The overclocking steps in percent. */
export const OVERCLOCKS = [0, 5, 10, 15, 20, 25, 30];

/** The scalar settings, in the order they are written. */
export const KEYS = ['date', 'time', 'boot', 'virtualization', 'xmp', 'secureBoot', 'password', 'fan', 'overclock'];

/** The settings of a computer that has just been reset. */
export const DEFAULTS = {
    date: '2026-01-01',
    time: '08:00',
    boot: ['disk', 'optical', 'usb', 'network'],
    virtualization: false,
    xmp: false,
    secureBoot: false,
    password: false,
    fan: 'normal',
    overclock: 0,
};

/** Percent of heat a fan takes away. */
export const COOLING = {silent: 0, normal: 5, performance: 10};

/** Heat the memory profile adds, in percent. */
export const XMP_HEAT = 5;

/** The heat above which a computer is unstable, and the heat above which it does not start. */
export const UNSTABLE_ABOVE = 10;
export const NO_START_ABOVE = 20;

/** Longest serialized settings in characters. */
export const MAX_TEXT = 400;

const BOOLEANS = ['virtualization', 'xmp', 'secureBoot', 'password'];

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

/**
 * Whether a text is a date of the calendar written YYYY-MM-DD.
 *
 * @param {*} text
 * @returns {boolean}
 */
export const validDate = (text) => {
    const match = typeof text === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(text) : null;
    if (!match) {
        return false;
    }
    const [year, month, day] = match.slice(1).map(Number);
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const length = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    return year >= 1980 && year <= 2099 && month >= 1 && month <= 12 && day >= 1 && day <= length;
};

/**
 * Whether a text is a time of the day written HH:MM.
 *
 * @param {*} text
 * @returns {boolean}
 */
export const validTime = (text) => {
    const match = typeof text === 'string' ? /^(\d{2}):(\d{2})$/.exec(text) : null;
    return !!match && Number(match[1]) <= 23 && Number(match[2]) <= 59;
};

const isOrder = (boot) => Array.isArray(boot) && boot.length === DEVICES.length
    && DEVICES.every((device) => boot.includes(device));

/**
 * The reason a value of a setting is not acceptable, or null.
 *
 * @param {string} key
 * @param {*} value
 * @returns {string|null}
 */
export const valueError = (key, value) => {
    let right;
    if (key === 'date') {
        right = validDate(value);
    } else if (key === 'time') {
        right = validTime(value);
    } else if (key === 'boot') {
        right = isOrder(value);
    } else if (key === 'fan') {
        right = FANS.includes(value);
    } else if (key === 'overclock') {
        right = OVERCLOCKS.includes(value);
    } else {
        right = BOOLEANS.includes(key) && typeof value === 'boolean';
    }
    return right ? null : key;
};

/**
 * A copy of the defaults with some settings changed.
 *
 * @param {Object} [partial]
 * @returns {Object|null} null when a given value is not acceptable
 */
export const withDefaults = (partial) => {
    const settings = JSON.parse(JSON.stringify(DEFAULTS));
    const given = partial && typeof partial === 'object' && !Array.isArray(partial) ? partial : {};
    for (const key of Object.keys(given)) {
        if (!KEYS.includes(key) || valueError(key, given[key])) {
            return null;
        }
        settings[key] = Array.isArray(given[key]) ? [...given[key]] : given[key];
    }
    return settings;
};

/**
 * What the machine can do: the hardware a scenario gives.
 *
 * @param {Object} [given] virt, xmp, overclock, bootable and unsigned
 * @returns {{virt: boolean, xmp: boolean, overclock: boolean, bootable: string[], unsigned: string[]}}
 */
export const machineOf = (given) => {
    const own = given && typeof given === 'object' ? given : {};
    const list = (key, fallback) => (Array.isArray(own[key]) ? own[key].filter((d) => DEVICES.includes(d)) : fallback);
    return {
        virt: has(own, 'virt') ? own.virt === true : true,
        xmp: has(own, 'xmp') ? own.xmp === true : true,
        overclock: has(own, 'overclock') ? own.overclock === true : true,
        bootable: list('bootable', ['disk']),
        unsigned: list('unsigned', []),
    };
};

/**
 * What the machine refuses of these settings.
 *
 * @param {Object} settings
 * @param {Object} machine
 * @returns {string[]} codes: novirt, noxmp, nooverclock
 */
export const refusals = (settings, machine) => {
    const reasons = [];
    if (settings.virtualization && !machine.virt) {
        reasons.push('novirt');
    }
    if (settings.xmp && !machine.xmp) {
        reasons.push('noxmp');
    }
    if (settings.overclock > 0 && !machine.overclock) {
        reasons.push('nooverclock');
    }
    return reasons;
};

/**
 * The heat of the processor and memory in percent over the rated speed, after the fan took its part away.
 *
 * @param {Object} settings
 * @returns {number}
 */
export const heat = (settings) => settings.overclock + (settings.xmp ? XMP_HEAT : 0) - COOLING[settings.fan];

/**
 * What happens at the next start.
 *
 * @param {Object} settings
 * @param {Object} machine
 * @returns {{state: string, device: string|null, reason: string, blocked: string[], heat: number}}
 *     state: stable, unstable or nostart; reason: ok, nostart, blocked or nodevice
 */
export const start = (settings, machine) => {
    const level = heat(settings);
    if (level > NO_START_ABOVE) {
        return {state: 'nostart', device: null, reason: 'nostart', blocked: [], heat: level};
    }
    const state = level > UNSTABLE_ABOVE ? 'unstable' : 'stable';
    const blocked = [];
    for (const device of settings.boot) {
        if (!machine.bootable.includes(device)) {
            continue;
        }
        if (settings.secureBoot && machine.unsigned.includes(device)) {
            blocked.push(device);
            continue;
        }
        return {state, device, reason: 'ok', blocked, heat: level};
    }
    return {state, device: null, reason: blocked.length ? 'blocked' : 'nodevice', blocked, heat: level};
};

/**
 * The settings as the text the answer holds.
 *
 * @param {Object} settings
 * @returns {string}
 */
export const serialize = (settings) => JSON.stringify(Object.fromEntries(KEYS.map((key) => [key, settings[key]])));

/**
 * The settings of an answer; null when the text is not a complete, acceptable set of settings.
 *
 * @param {*} text
 * @returns {Object|null}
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
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== KEYS.length) {
        return null;
    }
    return KEYS.every((key) => has(data, key) && !valueError(key, data[key])) ? withDefaults(data) : null;
};

/** The settings a requirement can fix. */
export const REQUIRABLE = KEYS.filter((key) => key !== 'boot');

/**
 * The things a scenario requires, in the order they are counted: each fixed setting, the first place to start from,
 * the place the machine really starts from, and a stable machine.
 *
 * @param {Object} spec set, bootFirst, bootsFrom and stable
 * @returns {string[]} for example "set:virtualization", "bootFirst", "bootsFrom", "stable"
 */
export const requirements = (spec) => {
    const own = spec && typeof spec === 'object' ? spec : {};
    const list = REQUIRABLE.filter((key) => own.set && has(own.set, key)).map((key) => `set:${key}`);
    ['bootFirst', 'bootsFrom'].forEach((key) => {
        if (has(own, key)) {
            list.push(key);
        }
    });
    if (own.stable === true) {
        list.push('stable');
    }
    return list;
};

/**
 * Whether one requirement is met.
 *
 * @param {string} requirement
 * @param {Object} spec
 * @param {Object} settings
 * @param {Object} machine
 * @returns {boolean}
 */
export const met = (requirement, spec, settings, machine) => {
    if (requirement.startsWith('set:')) {
        const key = requirement.slice(4);
        return settings[key] === spec.set[key];
    }
    if (requirement === 'bootFirst') {
        return settings.boot[0] === spec.bootFirst;
    }
    const result = start(settings, machine);
    return requirement === 'bootsFrom' ? result.device === spec.bootsFrom : result.state === 'stable';
};

/**
 * Mark settings against a scenario.
 *
 * @param {Object} config the scenario: scene.machine and spec
 * @param {Object|null} settings
 * @returns {{right: number, total: number, results: Object}} results: whether each requirement is met
 */
export const check = (config, settings) => {
    const spec = config.spec || {};
    const machine = machineOf(config.scene && config.scene.machine);
    const list = requirements(spec);
    const refused = !settings || refusals(settings, machine).length > 0;
    const results = {};
    list.forEach((requirement) => {
        results[requirement] = !refused && met(requirement, spec, settings, machine);
    });
    return {right: list.filter((requirement) => results[requirement]).length, total: list.length, results};
};

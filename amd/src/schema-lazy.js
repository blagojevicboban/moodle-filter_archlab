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
 * The archlab-v1 scenario format: validation of an exercise configuration. The PHP twin is
 * qtype_archlab\local\schema; both are tested with tests/fixtures/schema-vectors.json and report the same error codes.
 *
 * Pure functions without Moodle imports, so the same file is used by the viewer, tiny_archlab and the Node tests.
 *
 * @module     filter_archlab/schema-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const SCHEMA = 'archlab-v1';

import {DEVICES} from './engine/parts-lazy';
import {MAX_STEPS} from './engine/build-lazy';
import {DEVICES as BOOT_DEVICES, REQUIRABLE, valueError, withDefaults} from './engine/bios-lazy';
import {FAULTS} from './engine/faults-lazy';
import {COMPUTERS, MAX_CHECKS, MAX_LINE, MAX_SETUP, parseCheck} from './engine/install-lazy';

/** Modules a scenario can use. */
export const MODULES = ['numbers', 'cpu', 'memory', 'build', 'bios', 'processes', 'files', 'install'];

/** The tools of the BIOS and faults module and the inputs each of them takes. */
export const BIOS_TOOLS = {setup: ['machine', 'settings'], diagnose: ['fault']};

/** Assembly modes of the build module. */
export const BUILD_MODES = ['guided', 'free'];

/** The tools of the build module and the inputs each of them takes. */
export const BUILD_TOOLS = {assemble: ['case', 'stock', 'setup'], ports: ['devices']};

/** The number tools and the inputs each of them takes. */
export const NUMBER_TOOLS = {
    convert: ['value', 'from', 'to'],
    twos: ['value', 'width'],
    add: ['a', 'b', 'base', 'width', 'op'],
    bitwise: ['a', 'b', 'base', 'width', 'op'],
    text: ['text'],
    units: ['value', 'unit', 'to'],
};

const NUMBER_FIELDS = ['value', 'a', 'b', 'from', 'to', 'base', 'width', 'op', 'text', 'unit'];
const BASES = [2, 8, 10, 16];
const UNIT_NAMES = ['B', 'KB', 'MB', 'GB', 'KiB', 'MiB', 'GiB'];
const OPS = {add: ['add', 'sub'], bitwise: ['and', 'or', 'xor', 'not', 'shl', 'shr']};

/** The tools of the processor module and the inputs each of them takes. */
export const CPU_TOOLS = {
    run: ['program', 'timer', 'events'],
    irq: ['program', 'timer', 'events'],
    transfer: ['bytes', 'period', 'isr', 'setup'],
};

const CPU_LIMITS = {timer: [0, 255], bytes: [1, 64], period: [1, 1000], isr: [1, 100], setup: [0, 100]};

/** Largest serialized scenario in UTF-8 bytes. */
export const MAX_BYTES = 256 * 1024;

/** Deepest allowed nesting of objects and arrays. */
export const MAX_DEPTH = 32;

const MAX_U32 = 4294967295;
const ID = /^[a-z0-9_]{1,64}$/;
const PRESET = /^[a-z0-9-]{1,64}$/;

const isBoolean = (value) => typeof value === 'boolean';
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const isU32 = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_U32;
const isId = (value) => typeof value === 'string' && ID.test(value);
const isIdList = (value, min, max) => Array.isArray(value) && value.length >= min && value.length <= max && value.every(isId);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const onlyKeys = (object, keys) => Object.keys(object).every((key) => keys.includes(key));

const isEntryList = (value) => Array.isArray(value) && value.length <= MAX_STEPS
    && value.every((entry) => typeof entry === 'string' && entry.length <= 100);

const isDeviceList = (value) => isIdList(value, 1, 10) && new Set(value).size === value.length
    && value.every((name) => has(DEVICES, name));

/**
 * Whether a value nests deeper than the limit.
 *
 * @param {*} value
 * @param {number} left levels still allowed
 * @returns {boolean}
 */
const tooDeep = (value, left) => {
    if (value === null || typeof value !== 'object') {
        return false;
    }
    return left === 0 || Object.values(value).some((child) => tooDeep(child, left - 1));
};

/**
 * Check one optional field.
 *
 * @param {Object} object
 * @param {string} key
 * @param {Function} test
 * @param {string} code
 * @param {string[]} errors
 */
const optional = (object, key, test, code, errors) => {
    if (has(object, key) && !test(object[key])) {
        errors.push(code);
    }
};

/**
 * The checks of the build module. A scene, spec or constraints of the wrong type is already reported by validate().
 *
 * @param {Object} config
 * @param {string[]} errors
 */
const validateBuild = (config, errors) => {
    const {scene, spec, constraints} = config;
    if (!has(config, 'scene')) {
        errors.push('scene');
    }
    if (isObject(scene)) {
        const tool = has(scene, 'tool') ? scene.tool : 'assemble';
        if (typeof tool !== 'string' || !has(BUILD_TOOLS, tool)) {
            errors.push('tool');
        } else {
            if (!onlyKeys(scene, ['tool', ...BUILD_TOOLS[tool]])) {
                errors.push('scene');
            }
            if (tool === 'assemble' && !isId(scene.case)) {
                errors.push('case');
            }
            if (tool === 'assemble' && !isIdList(scene.stock, 1, 64)) {
                errors.push('stock');
            }
            if (tool === 'assemble') {
                optional(scene, 'setup', isEntryList, 'setup', errors);
            }
            if (tool === 'ports' && !isDeviceList(scene.devices)) {
                errors.push('devices');
            }
        }
    }
    if (isObject(spec)) {
        if (!onlyKeys(spec, ['purpose', 'budgetMinor', 'mustHave', 'ports'])) {
            errors.push('spec');
        }
        optional(spec, 'purpose', isId, 'purpose', errors);
        optional(spec, 'budgetMinor', isU32, 'budget', errors);
        optional(spec, 'mustHave', (v) => isIdList(v, 0, 32), 'musthave', errors);
        optional(spec, 'ports', (v) => isIdList(v, 0, 32), 'ports', errors);
    }
    if (isObject(constraints)) {
        if (!onlyKeys(constraints, ['mode', 'stepOrder', 'report'])) {
            errors.push('constraints');
        }
        optional(constraints, 'report', isBoolean, 'report', errors);
        optional(constraints, 'mode', (v) => BUILD_MODES.includes(v), 'mode', errors);
        optional(constraints, 'stepOrder', (v) => typeof v === 'boolean', 'steporder', errors);
    }
};


const isDeviceNames = (value) => Array.isArray(value) && value.length <= BOOT_DEVICES.length
    && new Set(value).size === value.length && value.every((name) => BOOT_DEVICES.includes(name));

/**
 * The checks of the machine of a setup scene.
 *
 * @param {*} machine
 * @returns {boolean}
 */
const isMachine = (machine) => isObject(machine) && onlyKeys(machine, ['virt', 'xmp', 'overclock', 'bootable', 'unsigned'])
    && ['virt', 'xmp', 'overclock'].every((key) => !has(machine, key) || typeof machine[key] === 'boolean')
    && ['bootable', 'unsigned'].every((key) => !has(machine, key) || isDeviceNames(machine[key]));

/**
 * The checks of the scene of the BIOS and faults module.
 *
 * @param {Object} scene
 * @param {string[]} errors
 * @returns {string|null} the tool of the scene, null when it is unknown
 */
const validateBiosScene = (scene, errors) => {
    const tool = has(scene, 'tool') ? scene.tool : 'setup';
    if (typeof tool !== 'string' || !has(BIOS_TOOLS, tool)) {
        errors.push('tool');
        return null;
    }
    if (!onlyKeys(scene, ['tool', ...BIOS_TOOLS[tool]])) {
        errors.push('scene');
    }
    if (tool === 'diagnose' && !(typeof scene.fault === 'string' && has(FAULTS, scene.fault))) {
        errors.push('fault');
    }
    if (tool === 'setup' && has(scene, 'machine') && !isMachine(scene.machine)) {
        errors.push('machine');
    }
    if (tool === 'setup' && has(scene, 'settings') && (!isObject(scene.settings) || !withDefaults(scene.settings))) {
        errors.push('settings');
    }
    return tool;
};

/**
 * The checks of the BIOS and faults module. A scene, spec or constraints of the wrong type is already reported by validate().
 *
 * @param {Object} config
 * @param {string[]} errors
 */
const validateBios = (config, errors) => {
    const {scene, spec, constraints} = config;
    if (!has(config, 'scene')) {
        errors.push('scene');
    }
    const tool = isObject(scene) ? validateBiosScene(scene, errors) : null;
    if (isObject(spec) && tool === 'setup') {
        if (!onlyKeys(spec, ['set', 'bootFirst', 'bootsFrom', 'stable'])) {
            errors.push('spec');
        }
        const goodSet = (v) => isObject(v) && Object.keys(v).every((key) => REQUIRABLE.includes(key) && !valueError(key, v[key]));
        optional(spec, 'set', goodSet, 'set', errors);
        optional(spec, 'bootFirst', (v) => BOOT_DEVICES.includes(v), 'bootfirst', errors);
        optional(spec, 'bootsFrom', (v) => BOOT_DEVICES.includes(v), 'bootsfrom', errors);
        optional(spec, 'stable', (v) => v === true, 'stable', errors);
    } else if (isObject(spec) && tool === 'diagnose') {
        if (!onlyKeys(spec, ['maxSteps'])) {
            errors.push('spec');
        }
        optional(spec, 'maxSteps', (v) => Number.isInteger(v) && v >= 1 && v <= 80, 'maxsteps', errors);
    }
    if (isObject(constraints)) {
        if (!onlyKeys(constraints, ['practice', 'report'])) {
            errors.push('constraints');
        }
        optional(constraints, 'practice', (v) => typeof v === 'boolean', 'practice', errors);
        optional(constraints, 'report', isBoolean, 'report', errors);
    }
};

/**
 * The error code of an input of a number tool, or null when it is acceptable.
 *
 * @param {string} tool
 * @param {string} name
 * @param {*} value
 * @returns {string|null}
 */
const numberFieldError = (tool, name, value) => {
    const shortText = (max) => typeof value === 'string' && Array.from(value).length <= max;
    if (name === 'value' || name === 'a' || name === 'b') {
        return shortText(64) ? null : 'value';
    }
    if (name === 'width') {
        return isU32(value) && value >= 2 && value <= 32 ? null : 'width';
    }
    if (name === 'op') {
        return (OPS[tool] || []).includes(value) ? null : 'op';
    }
    if (name === 'text') {
        return shortText(32) ? null : 'text';
    }
    if (name === 'unit' || (tool === 'units' && name === 'to')) {
        return UNIT_NAMES.includes(value) ? null : 'unit';
    }
    return BASES.includes(value) ? null : 'base';
};

/**
 * The checks of the numbers module. A scene or constraints of the wrong type is already reported by validate().
 *
 * @param {Object} config
 * @param {string[]} errors
 */
const validateNumbers = (config, errors) => {
    const {scene, constraints} = config;
    const report = (code) => {
        if (!errors.includes(code)) {
            errors.push(code);
        }
    };
    if (isObject(scene)) {
        const tool = has(scene, 'tool') ? scene.tool : 'convert';
        if (typeof tool !== 'string' || !has(NUMBER_TOOLS, tool)) {
            report('tool');
        } else {
            if (!onlyKeys(scene, ['tool', ...NUMBER_TOOLS[tool]])) {
                report('scene');
            }
            NUMBER_FIELDS.filter((name) => NUMBER_TOOLS[tool].includes(name) && has(scene, name)).forEach((name) => {
                const code = numberFieldError(tool, name, scene[name]);
                if (code) {
                    report(code);
                }
            });
        }
    }
    if (isObject(constraints)) {
        if (!onlyKeys(constraints, ['practice'])) {
            report('constraints');
        }
        optional(constraints, 'practice', (v) => typeof v === 'boolean', 'practice', errors);
    }
};

const isEvent = (e) => isObject(e) && onlyKeys(e, ['at', 'device', 'value']) && isU32(e.at) && e.at <= 100000
    && (e.device === 'button' || (e.device === 'key' && isU32(e.value) && e.value <= 255));

/**
 * The checks of the processor module. A scene or constraints of the wrong type is already reported by validate().
 *
 * @param {Object} config
 * @param {string[]} errors
 */
const validateCpu = (config, errors) => {
    const {scene, constraints} = config;
    if (isObject(scene)) {
        const tool = has(scene, 'tool') ? scene.tool : 'run';
        if (typeof tool !== 'string' || !has(CPU_TOOLS, tool)) {
            errors.push('tool');
        } else {
            if (!onlyKeys(scene, ['tool', ...CPU_TOOLS[tool]])) {
                errors.push('scene');
            }
            const inputs = CPU_TOOLS[tool];
            if (inputs.includes('program')) {
                optional(scene, 'program', (v) => typeof v === 'string' && Array.from(v).length <= 4000, 'program', errors);
                optional(scene, 'events', (v) => Array.isArray(v) && v.length <= 64 && v.every(isEvent), 'events', errors);
            }
            Object.entries(CPU_LIMITS).filter(([name]) => inputs.includes(name)).forEach(([name, [min, max]]) => {
                optional(scene, name, (v) => isU32(v) && v >= min && v <= max, name, errors);
            });
        }
    }
    if (isObject(constraints)) {
        if (!onlyKeys(constraints, ['practice'])) {
            errors.push('constraints');
        }
        optional(constraints, 'practice', (v) => typeof v === 'boolean', 'practice', errors);
    }
};

/**
 * The checks of the installation module. A scene, spec or constraints of the wrong type is already reported by validate().
 *
 * @param {Object} config
 * @param {string[]} errors
 */
const validateInstall = (config, errors) => {
    const {scene, spec, constraints} = config;
    if (!has(config, 'scene')) {
        errors.push('scene');
    }
    if (isObject(scene)) {
        if (!onlyKeys(scene, ['computer', 'setup'])) {
            errors.push('scene');
        }
        if (typeof scene.computer !== 'string' || !has(COMPUTERS, scene.computer)) {
            errors.push('computer');
        }
        const isLine = (v) => typeof v === 'string' && v.length <= MAX_LINE;
        optional(scene, 'setup', (v) => Array.isArray(v) && v.length <= MAX_SETUP && v.every(isLine), 'setup', errors);
    }
    if (isObject(spec)) {
        if (!onlyKeys(spec, ['checks'])) {
            errors.push('spec');
        }
        optional(spec, 'checks', (v) => Array.isArray(v) && v.length >= 1 && v.length <= MAX_CHECKS
            && v.every((line) => parseCheck(line) !== null), 'checks', errors);
    }
    if (isObject(constraints)) {
        if (!onlyKeys(constraints, ['report'])) {
            errors.push('constraints');
        }
        optional(constraints, 'report', isBoolean, 'report', errors);
    }
};

/**
 * Validate a decoded scenario.
 *
 * @param {*} config
 * @returns {{ok: boolean, errors: string[]}}
 */
export const validate = (config) => {
    if (!isObject(config)) {
        return {ok: false, errors: ['not_object']};
    }
    if (tooDeep(config, MAX_DEPTH)) {
        return {ok: false, errors: ['too_deep']};
    }
    const errors = [];
    if (config.schema !== SCHEMA) {
        errors.push('schema');
    }
    if (!MODULES.includes(config.module)) {
        errors.push('module');
    }
    if (!onlyKeys(config, ['schema', 'module', 'preset', 'meta', 'scene', 'spec', 'constraints'])) {
        errors.push('unknown_key');
    }
    optional(config, 'preset', (v) => typeof v === 'string' && PRESET.test(v), 'preset', errors);
    if (has(config, 'meta')) {
        const meta = config.meta;
        if (!isObject(meta) || !onlyKeys(meta, ['title', 'seed'])) {
            errors.push('meta');
        }
        if (isObject(meta)) {
            // Counted in code points, as mb_strlen does.
            optional(meta, 'title', (v) => typeof v === 'string' && Array.from(v).length <= 200, 'title', errors);
            optional(meta, 'seed', isU32, 'seed', errors);
        }
    }
    ['scene', 'spec', 'constraints'].forEach((key) => optional(config, key, isObject, key, errors));
    if (config.module === 'build') {
        validateBuild(config, errors);
    } else if (config.module === 'numbers') {
        validateNumbers(config, errors);
    } else if (config.module === 'cpu') {
        validateCpu(config, errors);
    } else if (config.module === 'bios') {
        validateBios(config, errors);
    } else if (config.module === 'install') {
        validateInstall(config, errors);
    }
    return {ok: errors.length === 0, errors};
};

/**
 * Decode and validate a serialized scenario.
 *
 * @param {string} raw JSON
 * @returns {{config: Object|null, errors: string[]}}
 */
export const parseConfig = (raw) => {
    if (typeof raw !== 'string') {
        return {config: null, errors: ['json']};
    }
    if (new TextEncoder().encode(raw).length > MAX_BYTES) {
        return {config: null, errors: ['too_large']};
    }
    let config;
    try {
        config = JSON.parse(raw);
    } catch (e) {
        return {config: null, errors: ['json']};
    }
    const result = validate(config);
    return {config: result.ok ? config : null, errors: result.errors};
};

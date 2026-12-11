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
 * @module     filter_archlab/schema
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const SCHEMA = 'archlab-v1';

/** Modules a scenario can use. */
export const MODULES = ['numbers', 'cpu', 'memory', 'build', 'bios', 'processes', 'files', 'install'];

/** Assembly modes of the build module. */
export const BUILD_MODES = ['guided', 'free'];

/** Largest serialized scenario in UTF-8 bytes. */
export const MAX_BYTES = 256 * 1024;

/** Deepest allowed nesting of objects and arrays. */
export const MAX_DEPTH = 32;

const MAX_U32 = 4294967295;
const ID = /^[a-z0-9_]{1,64}$/;
const PRESET = /^[a-z0-9-]{1,64}$/;

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const isU32 = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_U32;
const isId = (value) => typeof value === 'string' && ID.test(value);
const isIdList = (value, min, max) => Array.isArray(value) && value.length >= min && value.length <= max && value.every(isId);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const onlyKeys = (object, keys) => Object.keys(object).every((key) => keys.includes(key));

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
        if (!onlyKeys(scene, ['case', 'stock'])) {
            errors.push('scene');
        }
        if (!isId(scene.case)) {
            errors.push('case');
        }
        if (!isIdList(scene.stock, 1, 64)) {
            errors.push('stock');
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
        if (!onlyKeys(constraints, ['mode', 'stepOrder'])) {
            errors.push('constraints');
        }
        optional(constraints, 'mode', (v) => BUILD_MODES.includes(v), 'mode', errors);
        optional(constraints, 'stepOrder', (v) => typeof v === 'boolean', 'steporder', errors);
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

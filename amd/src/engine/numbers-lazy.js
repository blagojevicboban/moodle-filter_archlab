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
 * Number systems and data representation: bases, two's complement, UTF-8, units, and the `convert` check. The check has
 * a PHP twin in qtype_archlab\local\engine\convert, tested with tests/fixtures/convert-vectors.json.
 *
 * @module     filter_archlab/engine/numbers-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {MAX, toSigned, truncate, addFlags, subFlags} from './u32-lazy';

export const BASES = [2, 8, 10, 16];

/** Bytes in a unit: decimal (kB) and binary (KiB) prefixes. */
export const UNITS = {
    'B': 1, 'KB': 1000, 'MB': 1000000, 'GB': 1000000000, 'KiB': 1024, 'MiB': 1048576, 'GiB': 1073741824,
};

export const CHECK_MODES = ['base', 'twos', 'signed', 'add', 'sub'];

const DIGITS = '0123456789ABCDEF';
const PREFIX = {'2': /^0[bB]/, '8': /^0[oO]/, '16': /^0[xX]/};

/**
 * Read a whole number written in a base. Spaces, underscores and the prefix of the base are ignored.
 *
 * @param {*} text
 * @param {number} base 2, 8, 10 or 16
 * @param {boolean} signed whether a minus sign is allowed (decimal only)
 * @returns {{value: number, digits: string}|null} digits as written, without sign and prefix
 */
export const parseNumber = (text, base, signed = false) => {
    if (typeof text !== 'string' || text.length > 100 || !BASES.includes(base)) {
        return null;
    }
    let clean = text.replace(/[ \t\r\n_]/g, '');
    let negative = false;
    if (signed && base === 10 && clean.startsWith('-')) {
        negative = true;
        clean = clean.slice(1);
    }
    if (PREFIX[base]) {
        clean = clean.replace(PREFIX[base], '');
    }
    const digits = clean.toUpperCase();
    const allowed = DIGITS.slice(0, base);
    if (digits === '' || [...digits].some((d) => !allowed.includes(d))) {
        return null;
    }
    let value = 0;
    for (const digit of digits) {
        value = value * base + DIGITS.indexOf(digit);
        if (value > MAX) {
            return null;
        }
    }
    if (negative) {
        return value > 2147483648 ? null : {value: value === 0 ? 0 : -value, digits};
    }
    return {value, digits};
};

/**
 * Write a number that is not negative in a base.
 *
 * @param {number} value
 * @param {number} base
 * @param {number} length fill with zeros to this many digits
 * @returns {string}
 */
export const format = (value, base, length = 1) => value.toString(base).toUpperCase().padStart(length, '0');

/**
 * Digits needed for a width in a base (bases that are powers of two).
 *
 * @param {number} width bits
 * @param {number} base
 * @returns {number}
 */
export const digitsFor = (width, base) => (base === 10 ? 1 : Math.ceil(width / Math.log2(base)));

/**
 * The repeated division by the base; the digits are the remainders, read from the last.
 *
 * @param {number} value not negative
 * @param {number} base
 * @returns {Array<{dividend: number, quotient: number, remainder: number, digit: string}>}
 */
export const divisionSteps = (value, base) => {
    const steps = [];
    let dividend = value;
    do {
        const quotient = Math.floor(dividend / base);
        const remainder = dividend % base;
        steps.push({dividend, quotient, remainder, digit: DIGITS[remainder]});
        dividend = quotient;
    } while (dividend > 0);
    return steps;
};

/**
 * The value of digits by the weights of their places.
 *
 * @param {string} digits
 * @param {number} base
 * @returns {Array<{digit: string, value: number, power: number, weight: number, product: number}>}
 */
export const placeSteps = (digits, base) => [...digits].map((digit, i) => {
    const power = digits.length - 1 - i;
    const value = DIGITS.indexOf(digit);
    const weight = base ** power;
    return {digit, value, power, weight, product: value * weight};
});

/**
 * Two's complement of a signed number: for a negative one, invert the bits of its absolute value and add one.
 *
 * @param {number} value
 * @param {number} width 2 to 32
 * @returns {{fits: boolean, min: number, max: number, bits?: string, magnitude?: string, inverted?: string}}
 */
export const twosComplement = (value, width) => {
    const half = 2 ** (width - 1);
    const range = {min: -half, max: half - 1};
    if (value < range.min || value > range.max) {
        return {fits: false, ...range};
    }
    const bits = format(truncate(value, width), 2, width);
    if (value >= 0) {
        return {fits: true, ...range, bits};
    }
    const magnitude = format(-value, 2, width);
    const inverted = [...magnitude].map((b) => (b === '1' ? '0' : '1')).join('');
    return {fits: true, ...range, bits, magnitude, inverted};
};

/**
 * Addition or subtraction bit by bit, with the carry (borrow) of every place, and the flags.
 *
 * @param {number} a
 * @param {number} b
 * @param {number} width
 * @param {boolean} subtract
 * @returns {{a: string, b: string, carries: string, bits: string, flags: Object, signed: Object, unsigned: Object}}
 */
export const addSteps = (a, b, width, subtract) => {
    const x = format(truncate(a, width), 2, width);
    const y = format(truncate(b, width), 2, width);
    let carry = 0;
    let carries = '';
    for (let i = width - 1; i >= 0; i--) {
        // The carry that comes into this place is written above it.
        carries = `${carry}${carries}`;
        const sum = subtract ? Number(x[i]) - Number(y[i]) - carry : Number(x[i]) + Number(y[i]) + carry;
        carry = (subtract ? sum < 0 : sum > 1) ? 1 : 0;
    }
    const flags = (subtract ? subFlags : addFlags)(a, b, width);
    return {
        a: x,
        b: y,
        carries,
        bits: format(flags.result, 2, width),
        flags,
        unsigned: {a: truncate(a, width), b: truncate(b, width), result: flags.result},
        signed: {a: toSigned(a, width), b: toSigned(b, width), result: toSigned(flags.result, width)},
    };
};

/**
 * The UTF-8 bytes of a code point.
 *
 * @param {number} code
 * @returns {number[]}
 */
export const utf8Bytes = (code) => {
    if (code < 0x80) {
        return [code];
    }
    // 2 bytes up to U+07FF, 3 up to U+FFFF, 4 above.
    const length = 2 + (code >= 0x800) + (code >= 0x10000);
    const bytes = [];
    let rest = code;
    for (let i = 1; i < length; i++) {
        bytes.unshift(0x80 + (rest % 64));
        rest = Math.floor(rest / 64);
    }
    // The first byte starts with as many ones as there are bytes.
    bytes.unshift((256 - 2 ** (8 - length)) + rest);
    return bytes;
};

/**
 * Every character of a text with its code point and bytes.
 *
 * @param {string} text
 * @returns {Array<{char: string, code: number, ascii: boolean, bytes: number[]}>}
 */
export const encodeText = (text) => Array.from(text).map((char) => {
    const code = char.codePointAt(0);
    return {char, code, ascii: code < 128, bytes: utf8Bytes(code)};
});

/**
 * An amount of data in another unit, exactly: the whole part and up to six decimals.
 *
 * @param {number} value
 * @param {string} from
 * @param {string} to
 * @returns {{bytes: string, whole: string, decimals: string, exact: boolean}}
 */
export const convertUnits = (value, from, to) => {
    const bytes = BigInt(value) * BigInt(UNITS[from]);
    const divisor = BigInt(UNITS[to]);
    let rest = bytes % divisor;
    let decimals = '';
    while (rest !== BigInt(0) && decimals.length < 6) {
        rest *= BigInt(10);
        decimals += String(rest / divisor);
        rest %= divisor;
    }
    return {bytes: String(bytes), whole: String(bytes / divisor), decimals, exact: rest === BigInt(0)};
};

const isWhole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

const isArithmetic = (mode) => mode === 'add' || mode === 'sub';

/**
 * Which of the bases and the width of a definition cannot be used in its mode.
 *
 * @param {Object} config
 * @returns {string[]}
 */
const settingErrors = (config) => {
    const {mode, from, to, width} = config;
    const allowed = (which) => (mode === which ? [2, 16] : BASES);
    const errors = [];
    if (mode !== 'twos' && !allowed('signed').includes(from)) {
        errors.push('from');
    }
    if (mode !== 'signed' && !allowed('twos').includes(to)) {
        errors.push('to');
    }
    if (mode !== 'base' && !isWhole(width, 2, 32)) {
        errors.push('width');
    }
    return errors;
};

/**
 * Read the given numbers of a definition whose bases and width are right.
 *
 * @param {Object} config
 * @returns {{errors: string[], first: ?number, second: ?number}}
 */
const givenNumbers = (config) => {
    const {mode, value, value2, from, width} = config;
    const twos = mode === 'twos';
    const bounded = mode !== 'base' && !twos;
    const read = (text, base, signed) => {
        const number = parseNumber(text, base, signed);
        return number && !(bounded && number.value >= 2 ** width) ? number.value : null;
    };
    const first = read(value, twos ? 10 : from, twos);
    const second = isArithmetic(mode) ? read(value2, from, false) : 0;
    const errors = [];
    if (first === null || (twos && !twosComplement(first, width).fits)) {
        errors.push('value');
    }
    if (second === null) {
        errors.push('value2');
    }
    return {errors, first, second};
};

/**
 * The result of a definition that can be solved.
 *
 * @param {Object} config
 * @param {number} first
 * @param {number} second
 * @returns {{value: number, digits: number, carry: ?number, overflow: ?number}}
 */
const expectedResult = (config, first, second) => {
    const {mode, to, width} = config;
    if (mode === 'base') {
        return {value: first, digits: 0};
    }
    if (mode === 'twos') {
        return {value: truncate(first, width), digits: digitsFor(width, to)};
    }
    if (mode === 'signed') {
        return {value: toSigned(first, width), digits: 0};
    }
    const flags = (mode === 'add' ? addFlags : subFlags)(first, second, width);
    return {value: flags.result, digits: 0, carry: flags.carry, overflow: flags.overflow};
};

/**
 * Check the definition of a `convert` question and solve it.
 *
 * @param {Object} config mode, value, value2, from, to, width, flags
 * @returns {{errors: string[], expected: Object|null}} expected: value, digits (exact length or 0), carry, overflow
 */
export const solveConvert = (config) => {
    if (!CHECK_MODES.includes(config.mode)) {
        return {errors: ['mode'], expected: null};
    }
    let errors = settingErrors(config);
    if (errors.length) {
        return {errors, expected: null};
    }
    const numbers = givenNumbers(config);
    errors = numbers.errors;
    return {errors, expected: errors.length ? null : expectedResult(config, numbers.first, numbers.second)};
};

/**
 * Grade a response to a `convert` question. The value is compared, never the text.
 *
 * @param {Object} config
 * @param {{answer: ?string, carry: ?string, overflow: ?string}} response
 * @returns {{right: number, total: number}} correct parts out of the parts asked
 */
export const checkConvert = (config, response) => {
    const {errors, expected} = solveConvert(config);
    const asksFlags = isArithmetic(config.mode) && config.flags === true;
    const total = asksFlags ? 3 : 1;
    if (errors.length) {
        return {right: 0, total};
    }
    const base = config.mode === 'signed' ? 10 : config.to;
    const answer = parseNumber(response.answer, base, config.mode === 'signed');
    let right = answer && answer.value === expected.value
        && (expected.digits === 0 || answer.digits.length === expected.digits) ? 1 : 0;
    if (asksFlags) {
        right += response.carry === String(expected.carry) ? 1 : 0;
        right += response.overflow === String(expected.overflow) ? 1 : 0;
    }
    return {right, total};
};

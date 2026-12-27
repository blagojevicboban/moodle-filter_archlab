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
 * Unsigned 32-bit integer arithmetic: the only source of numbers of the ArchLab engines. The PHP twin is
 * qtype_archlab\local\engine\u32; both are tested with tests/fixtures/u32-vectors.json.
 *
 * Operands may be any safe integers; they are first reduced modulo 2^32 (negative numbers as two's complement).
 *
 * @module     filter_archlab/engine/u32-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* eslint-disable no-bitwise */

export const MAX = 0xFFFFFFFF;

/**
 * Reduce an integer modulo 2^32.
 *
 * @param {number} value safe integer
 * @returns {number}
 */
export const u32 = (value) => {
    if (!Number.isSafeInteger(value)) {
        throw new RangeError('not_integer');
    }
    return Number(BigInt.asUintN(32, BigInt(value)));
};

/**
 * 2 to the power of a width in bits, 1 to 32.
 *
 * @param {number} bits
 * @returns {number}
 */
const span = (bits) => {
    if (!Number.isInteger(bits) || bits < 1 || bits > 32) {
        throw new RangeError('width');
    }
    return 2 ** bits;
};

/**
 * A checked shift count.
 *
 * @param {number} count
 * @returns {number}
 */
const shiftCount = (count) => {
    if (!Number.isSafeInteger(count) || count < 0) {
        throw new RangeError('shift');
    }
    return count;
};

/**
 * A checked divisor.
 *
 * @param {number} value
 * @returns {number}
 */
const divisor = (value) => {
    const b = u32(value);
    if (b === 0) {
        throw new RangeError('division_by_zero');
    }
    return b;
};

export const add = (a, b) => u32(u32(a) + u32(b));
export const sub = (a, b) => u32(u32(a) - u32(b));
export const mul = (a, b) => Number(BigInt.asUintN(32, BigInt(u32(a)) * BigInt(u32(b))));
export const div = (a, b) => {
    const d = divisor(b);
    return Math.floor(u32(a) / d);
};
export const rem = (a, b) => {
    const d = divisor(b);
    return u32(a) % d;
};
export const and = (a, b) => (u32(a) & u32(b)) >>> 0;
export const or = (a, b) => (u32(a) | u32(b)) >>> 0;
export const xor = (a, b) => (u32(a) ^ u32(b)) >>> 0;
export const not = (a) => (~u32(a)) >>> 0;
export const shl = (a, count) => (shiftCount(count) >= 32 ? 0 : (u32(a) << count) >>> 0);
export const shr = (a, count) => (shiftCount(count) >= 32 ? 0 : u32(a) >>> count);

/**
 * The lowest bits of a value.
 *
 * @param {number} value
 * @param {number} bits width
 * @returns {number}
 */
export const truncate = (value, bits) => u32(value) % span(bits);

/**
 * The lowest bits of a value read as a two's complement number.
 *
 * @param {number} value
 * @param {number} bits width
 * @returns {number}
 */
export const toSigned = (value, bits) => {
    const low = truncate(value, bits);
    return low >= span(bits) / 2 ? low - span(bits) : low;
};

/**
 * Arithmetic shift right in the given width: the sign bit is copied.
 *
 * @param {number} value
 * @param {number} count
 * @param {number} bits width
 * @returns {number}
 */
export const sar = (value, count, bits) => {
    const step = Math.min(shiftCount(count), 32);
    return truncate(Math.floor(toSigned(value, bits) / (2 ** step)), bits);
};

/**
 * The result of an operation with its flags.
 *
 * @param {number} result already in the width
 * @param {number} bits
 * @param {boolean} carry
 * @param {number} signed the exact signed result
 * @returns {{result: number, carry: number, overflow: number, zero: number, negative: number}}
 */
const flagged = (result, bits, carry, signed) => {
    const half = span(bits) / 2;
    return {
        result,
        carry: carry ? 1 : 0,
        overflow: signed < -half || signed >= half ? 1 : 0,
        zero: result === 0 ? 1 : 0,
        negative: result >= half ? 1 : 0,
    };
};

/**
 * Addition with carry in a given width.
 *
 * @param {number} a
 * @param {number} b
 * @param {number} bits width
 * @param {number} carryIn 0 or 1
 * @returns {{result: number, carry: number, overflow: number, zero: number, negative: number}}
 */
export const addFlags = (a, b, bits, carryIn = 0) => {
    const c = carryIn ? 1 : 0;
    const sum = truncate(a, bits) + truncate(b, bits) + c;
    return flagged(sum % span(bits), bits, sum >= span(bits), toSigned(a, bits) + toSigned(b, bits) + c);
};

/**
 * Subtraction with borrow in a given width; carry is 1 when a borrow was needed.
 *
 * @param {number} a
 * @param {number} b
 * @param {number} bits width
 * @param {number} borrowIn 0 or 1
 * @returns {{result: number, carry: number, overflow: number, zero: number, negative: number}}
 */
export const subFlags = (a, b, bits, borrowIn = 0) => {
    const c = borrowIn ? 1 : 0;
    const difference = truncate(a, bits) - truncate(b, bits) - c;
    return flagged((difference + span(bits)) % span(bits), bits, difference < 0,
        toSigned(a, bits) - toSigned(b, bits) - c);
};

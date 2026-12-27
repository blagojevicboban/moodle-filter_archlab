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
 * What the number tools show for their inputs: tables of steps. Pure functions, tested in Node.
 *
 * A cell is {text} or {key} (a string of filter_archlab). A cell with `answer` is one the student fills in when
 * practising; `base` says in which base the answer is read.
 *
 * @module     filter_archlab/modules/numbers_model-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {BASES, UNITS, parseNumber, format, digitsFor, divisionSteps, placeSteps, twosComplement, addSteps,
    encodeText, convertUnits} from '../engine/numbers-lazy';
import * as u32 from '../engine/u32-lazy';

export const TOOLS = ['convert', 'twos', 'add', 'bitwise', 'text', 'units'];
export const ADD_OPS = ['add', 'sub'];
export const BIT_OPS = ['and', 'or', 'xor', 'not', 'shl', 'shr'];

/** The inputs of each tool with their values when the scenario gives none. */
export const DEFAULTS = {
    convert: {value: '45', from: 10, to: 2},
    twos: {value: '-45', width: 8},
    add: {a: '01111111', b: '00000001', base: 2, width: 8, op: 'add'},
    bitwise: {a: '11001010', b: '00001111', base: 2, width: 8, op: 'and'},
    text: {text: 'Aš ћ'},
    units: {value: '500', unit: 'GB', to: 'GiB'},
};

const text = (value) => ({text: String(value)});
const key = (value) => ({key: value});
const answer = (value, base = 10) => ({text: String(value), answer: true, base});

/**
 * Number system conversion: division by the base, or the weights of the places.
 *
 * @param {Object} p value, from, to
 * @returns {Object}
 */
const convert = (p) => {
    const {value, from, to} = p;
    const number = parseNumber(value, from);
    if (!number) {
        return {error: 'error_number'};
    }
    const tables = [];
    if (from !== 10) {
        const places = placeSteps(number.digits, from);
        tables.push({
            title: 'table_places',
            headers: ['head_digit', 'head_weight', 'head_product'],
            rows: places.map((p) => [text(p.digit), text(`${from}^${p.power} = ${p.weight}`), answer(p.product)])
                .concat([[key('head_sum'), text(''), answer(number.value)]]),
        });
    }
    if (to !== 10) {
        const steps = divisionSteps(number.value, to);
        tables.push({
            title: 'table_division',
            headers: ['head_dividend', 'head_quotient', 'head_remainder', 'head_digit'],
            rows: steps.map((s) => [text(`${s.dividend} : ${to}`), answer(s.quotient), answer(s.remainder),
                answer(s.digit, to)]),
        });
    }
    return {tables, results: [{label: 'label_result', cell: answer(format(number.value, to), to)}]};
};

/**
 * Two's complement: absolute value, inverted bits, plus one.
 *
 * @param {Object} p value (decimal, may be negative), width
 * @returns {Object}
 */
const twos = (p) => {
    const {value, width} = p;
    const number = parseNumber(value, 10, true);
    if (!number) {
        return {error: 'error_number'};
    }
    const result = twosComplement(number.value, width);
    if (!result.fits) {
        return {error: 'error_range', a: `${result.min} … ${result.max}`};
    }
    const rows = result.inverted === undefined ? [] : [
        [key('row_magnitude'), answer(result.magnitude, 2)],
        [key('row_inverted'), answer(result.inverted, 2)],
        [key('row_plusone'), answer(result.bits, 2)],
    ];
    return {
        tables: rows.length ? [{title: 'table_twos', headers: ['head_step', 'head_bits'], rows}] : [],
        results: [
            {label: 'label_bits', cell: answer(result.bits, 2)},
            {label: 'label_hex', cell: answer(format(parseInt(result.bits, 2), 16, digitsFor(width, 16)), 16)},
        ],
    };
};

/**
 * Both operands of an arithmetic or bit tool, or null when one cannot be read in the width.
 *
 * @param {Object} p
 * @param {boolean} second whether the second operand is used
 * @returns {number[]|null}
 */
const operands = (p, second = true) => {
    const {a, b, base, width} = p;
    const first = parseNumber(a, base);
    const other = second ? parseNumber(b, base) : {value: 0};
    if (!first || !other || first.value >= 2 ** width || other.value >= 2 ** width) {
        return null;
    }
    return [first.value, other.value];
};

/**
 * Addition and subtraction with carries and flags.
 *
 * @param {Object} p
 * @returns {Object}
 */
const add = (p) => {
    const values = operands(p);
    if (!values) {
        return {error: 'error_operand'};
    }
    const subtract = p.op === 'sub';
    const s = addSteps(values[0], values[1], p.width, subtract);
    const flag = (value) => answer(value);
    return {
        tables: [{
            title: 'table_add',
            headers: ['head_row', 'head_bits', 'head_unsigned', 'head_signed'],
            rows: [
                [key(subtract ? 'row_borrow' : 'row_carry'), answer(s.carries, 2), text(''), text('')],
                [text('A'), text(s.a), text(s.unsigned.a), text(s.signed.a)],
                [text(subtract ? '− B' : '+ B'), text(s.b), text(s.unsigned.b), text(s.signed.b)],
                [text('='), answer(s.bits, 2), answer(s.unsigned.result), answer(s.signed.result)],
            ],
        }],
        results: [
            {label: 'flag_carry', cell: flag(s.flags.carry)},
            {label: 'flag_overflow', cell: flag(s.flags.overflow)},
            {label: 'flag_zero', cell: flag(s.flags.zero)},
            {label: 'flag_negative', cell: flag(s.flags.negative)},
        ],
    };
};

/**
 * Bit operations.
 *
 * @param {Object} p
 * @returns {Object}
 */
const bitwise = (p) => {
    const shift = p.op === 'shl' || p.op === 'shr';
    const unary = p.op === 'not';
    let values = operands(p, !unary && !shift);
    const count = shift ? parseNumber(p.b, 10) : null;
    if (!values || (shift && (!count || count.value > 32))) {
        return {error: 'error_operand'};
    }
    const [a, b] = values;
    const raw = unary ? u32.not(a) : u32[p.op](a, shift ? count.value : b);
    const result = u32.truncate(raw, p.width);
    const bits = (v) => text(format(v, 2, p.width));
    const rows = [[text('A'), bits(a), text(a)]];
    if (!unary && !shift) {
        rows.push([text('B'), bits(b), text(b)]);
    }
    const name = shift ? `${p.op === 'shl' ? '<<' : '>>'} ${count.value}` : p.op.toUpperCase();
    rows.push([text(name), answer(format(result, 2, p.width), 2), answer(result)]);
    return {
        tables: [{title: 'table_bits', headers: ['head_row', 'head_bits', 'head_unsigned'], rows}],
        results: [{label: 'label_hex', cell: answer(format(result, 16, digitsFor(p.width, 16)), 16)}],
    };
};

/**
 * Characters, code points and UTF-8 bytes.
 *
 * @param {Object} p
 * @returns {Object}
 */
const characters = (p) => {
    const value = p.text;
    const list = encodeText(value);
    return {
        tables: [{
            title: 'table_text',
            headers: ['head_char', 'head_code', 'head_ascii', 'head_bytes', 'head_bits'],
            rows: list.map((c) => [text(c.char), text(`U+${format(c.code, 16, 4)}`),
                c.ascii ? text(c.code) : text('—'),
                answer(c.bytes.map((byte) => format(byte, 16, 2)).join(' '), 16),
                text(c.bytes.map((byte) => format(byte, 2, 8)).join(' '))]),
        }],
        results: [{label: 'label_bytes', cell: answer(list.reduce((sum, c) => sum + c.bytes.length, 0))}],
    };
};

/**
 * Units of data.
 *
 * @param {Object} p
 * @returns {Object}
 */
const units = (p) => {
    const {value, unit, to} = p;
    const number = parseNumber(value, 10);
    if (!number) {
        return {error: 'error_number'};
    }
    const r = convertUnits(number.value, unit, to);
    const shown = r.decimals ? `${r.whole}.${r.decimals}${r.exact ? '' : '…'}` : r.whole;
    return {
        tables: [{
            title: 'table_units',
            headers: ['head_unit', 'head_bytes'],
            rows: [unit, to].map((u) => [text(u), text(UNITS[u])]),
        }],
        results: [
            {label: 'label_bytes', cell: answer(r.bytes)},
            {label: 'label_result', cell: text(`${shown} ${to}`)},
        ],
    };
};

const BUILDERS = {convert, twos, add, bitwise, text: characters, units};

/**
 * The view of a tool.
 *
 * @param {string} tool
 * @param {Object} params inputs; missing ones take the defaults
 * @returns {{error: string, a?: string}|{tables: Array, results: Array}}
 */
export const view = (tool, params) => BUILDERS[tool]({...DEFAULTS[tool], ...params});

/**
 * Whether what the student typed is the expected answer: numbers are compared by value, bit strings and byte lists
 * digit by digit without spaces.
 *
 * @param {{text: string, base: number}} cell
 * @param {string} typed
 * @returns {boolean}
 */
export const matches = (cell, typed) => {
    const clean = (s) => String(s).replace(/[ \t\r\n_]/g, '').toUpperCase();
    const expected = cell.text.startsWith('-') ? parseNumber(cell.text, 10, true) : null;
    if (expected) {
        const got = parseNumber(typed, 10, true);
        return !!got && got.value === expected.value;
    }
    // Leading zeros carry the width of bits and bytes, so those are compared as written.
    if (cell.base !== 10) {
        return clean(typed) === clean(cell.text);
    }
    const got = parseNumber(typed, 10);
    return got ? got.value === Number(cell.text) : clean(typed) === clean(cell.text);
};

export {BASES};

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
 * The ARC-8 assembler. The PHP twin is qtype_archlab\local\engine\asm; both are tested with
 * tests/fixtures/cpu-vectors.json.
 *
 * @module     filter_archlab/engine/asm-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {INSTRUCTIONS, OPERAND_MODES, VECTORS, IRQ} from './isa-lazy';

/** Longest source in characters. */
export const MAX_SOURCE = 4000;

const NUMBER = /^-?(0[xX][0-9a-fA-F]{1,4}|0[bB][01]{1,16}|[0-9]{1,5})$/;
const CHAR = /^'([ -~])'$/;
const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,31}$/;
const LABEL = /^([A-Za-z_][A-Za-z0-9_]{0,31}):[ \t]*/;

const OPCODES = {};
INSTRUCTIONS.forEach(([opcode, name, mode]) => {
    OPCODES[name] = OPCODES[name] || {};
    OPCODES[name][mode] = opcode;
});

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
// Only ASCII letters change case, as in PHP.
const upperCase = (text) => text.replace(/[a-z]/g, (c) => c.toUpperCase());
const lowerCase = (text) => text.replace(/[A-Z]/g, (c) => c.toLowerCase());
const trim = (text) => text.replace(/^[ \t\r]+|[ \t\r]+$/g, '');

/**
 * A line without its comment; a semicolon between quotes is a character.
 *
 * @param {string} line
 * @returns {string}
 */
const stripComment = (line) => trim(line.replace(/('[ -~]')|;[\s\S]*$/g, (match, quoted) => quoted || ''));

/**
 * The value of a number, character or label, or null.
 *
 * @param {string} text
 * @param {Map} labels
 * @returns {{value: ?number, code: ?string}}
 */
const evaluate = (text, labels) => {
    const char = text.match(CHAR);
    if (char) {
        return {value: char[1].charCodeAt(0)};
    }
    if (NUMBER.test(text)) {
        const negative = text.startsWith('-');
        const value = Number(negative ? text.slice(1) : text);
        return {value: negative && value !== 0 ? -value : value};
    }
    if (NAME.test(text)) {
        return labels.has(text) ? {value: labels.get(text)} : {code: 'label_unknown'};
    }
    return {code: 'operand'};
};

/**
 * The mnemonic, mode and operand text of an instruction.
 *
 * @param {string} name upper case mnemonic
 * @param {string} operand
 * @returns {{opcode: number, mode: string, text: string}|null}
 */
const parseInstruction = (name, operand) => {
    const modes = OPCODES[name];
    const upper = upperCase(operand);
    let mode;
    let text = operand;
    if (operand === '') {
        mode = has(modes, 'none') ? 'none' : 'a';
    } else if (operand.startsWith('#')) {
        mode = 'imm';
        text = trim(operand.slice(1));
    } else if (upper.replace(/[ \t]/g, '') === '[B]') {
        mode = 'ind';
    } else if (upper === 'A' || upper === 'B') {
        mode = lowerCase(upper);
    } else {
        mode = ['dir', 'addr', 'port'].find((m) => has(modes, m));
    }
    return mode !== undefined && has(modes, mode) ? {opcode: modes[mode], mode, text} : null;
};

/**
 * The items of a .byte list: commas separate them unless they are a quoted comma.
 *
 * @param {string} text
 * @returns {string[]}
 */
const items = (text) => (text.match(/'[ -~]'|[^,]+|,/g) || []).reduce((list, token) => {
    if (token === ',') {
        list.push('');
    } else {
        list[list.length - 1] += token;
    }
    return list;
}, ['']).map(trim);

/**
 * First pass: split the source into statements and give every label its address.
 *
 * @param {string[]} lines
 * @param {Function} fail
 * @param {Map} labels
 * @returns {Array}
 */
const layout = (lines, fail, labels) => {
    const statements = [];
    let address = 0;
    lines.forEach((raw, index) => {
        const line = index + 1;
        let text = stripComment(raw);
        const label = text.match(LABEL);
        if (label) {
            if (labels.has(label[1])) {
                fail(line, 'label_duplicate');
            }
            labels.set(label[1], address);
            text = text.slice(label[0].length);
        }
        if (text === '') {
            return;
        }
        const parts = text.match(/^([^ \t]+)[ \t]*([\s\S]*)$/);
        const word = lowerCase(parts[1]);
        const rest = parts[2];
        if (word === '.org') {
            const {value} = evaluate(rest, new Map());
            if (value === undefined || value < 0 || value > 255) {
                fail(line, 'range');
            } else {
                address = value;
            }
        } else if (word === '.byte') {
            const list = items(rest);
            statements.push({line, address, bytes: list});
            address += list.length;
        } else if (word === '.vector') {
            statements.push({line, vector: items(rest)});
        } else if (has(OPCODES, upperCase(word))) {
            const instruction = parseInstruction(upperCase(word), rest);
            if (!instruction) {
                fail(line, 'operand');
                return;
            }
            statements.push({line, address, instruction});
            address += OPERAND_MODES.includes(instruction.mode) ? 2 : 1;
        } else {
            fail(line, 'unknown');
        }
    });
    return statements;
};

/**
 * Assemble a program.
 *
 * @param {string} source
 * @returns {{errors: Array<{line: number, code: string}>, bytes: number[], size: number, lines: Object}}
 *     bytes: the 256 bytes of memory; size: bytes of instructions and data; lines: line number by address
 */
export const assemble = (source) => {
    const bytes = new Array(256).fill(0);
    const used = new Array(256).fill(false);
    const errors = [];
    const lines = {};
    let size = 0;
    const fail = (line, code) => {
        if (!errors.some((e) => e.line === line)) {
            errors.push({line, code});
        }
    };
    if (typeof source !== 'string' || Array.from(source).length > MAX_SOURCE) {
        return {errors: [{line: 0, code: 'too_long'}], bytes, size, lines};
    }
    const labels = new Map();
    const statements = layout(source.split('\n'), fail, labels);

    const put = (line, address, value) => {
        if (address > 255) {
            fail(line, 'range');
        } else if (used[address]) {
            fail(line, 'overlap');
        } else {
            used[address] = true;
            bytes[address] = value;
        }
    };
    // A value in a range; a negative one is stored as its two's complement.
    const value = (line, text, min) => {
        const result = evaluate(text, labels);
        if (result.code) {
            fail(line, result.code);
            return 0;
        }
        if (result.value < min || result.value > 255) {
            fail(line, 'range');
            return 0;
        }
        return result.value < 0 ? result.value + 256 : result.value;
    };

    statements.forEach((s) => {
        if (s.bytes) {
            s.bytes.forEach((text, i) => put(s.line, s.address + i, value(s.line, text, -128)));
            size += s.bytes.length;
        } else if (s.vector) {
            if (s.vector.length !== 2) {
                fail(s.line, 'operand');
                return;
            }
            const n = value(s.line, s.vector[0], 0);
            if (n >= IRQ.length) {
                fail(s.line, 'range');
                return;
            }
            put(s.line, VECTORS + n, value(s.line, s.vector[1], 0));
        } else {
            const {opcode, mode, text} = s.instruction;
            lines[s.address] = s.line;
            put(s.line, s.address, opcode);
            size += 1;
            if (OPERAND_MODES.includes(mode)) {
                put(s.line, s.address + 1, value(s.line, text, mode === 'imm' ? -128 : 0));
                size += 1;
            }
        }
    });
    errors.sort((a, b) => a.line - b.line);
    return {errors, bytes, size, lines};
};

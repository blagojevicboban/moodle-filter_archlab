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
 * The instruction set of ARC-8: opcodes, mnemonics and addressing modes (docs/SEMANTICS.md, section 4).
 *
 * @module     filter_archlab/engine/isa-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Modes: none, imm (#n), dir (address), ind ([B]), a, b (register), addr (jump target), port. */
export const INSTRUCTIONS = [
    [0x00, 'HLT', 'none'], [0x01, 'NOP', 'none'],
    [0x10, 'LDA', 'imm'], [0x11, 'LDA', 'dir'], [0x12, 'LDA', 'ind'], [0x13, 'LDB', 'imm'], [0x14, 'LDB', 'dir'],
    [0x15, 'STA', 'dir'], [0x16, 'STA', 'ind'], [0x17, 'TAB', 'none'], [0x18, 'TBA', 'none'],
    [0x20, 'ADD', 'b'], [0x21, 'ADD', 'imm'], [0x22, 'SUB', 'b'], [0x23, 'SUB', 'imm'], [0x24, 'AND', 'b'],
    [0x25, 'AND', 'imm'], [0x26, 'OR', 'b'], [0x27, 'OR', 'imm'], [0x28, 'XOR', 'b'], [0x29, 'XOR', 'imm'],
    [0x2A, 'CMP', 'b'], [0x2B, 'CMP', 'imm'], [0x2C, 'NOT', 'none'], [0x2D, 'SHL', 'none'], [0x2E, 'SHR', 'none'],
    [0x30, 'INC', 'a'], [0x31, 'INC', 'b'], [0x32, 'DEC', 'a'], [0x33, 'DEC', 'b'],
    [0x34, 'ADD', 'dir'], [0x35, 'SUB', 'dir'], [0x36, 'CMP', 'dir'],
    [0x40, 'JMP', 'addr'], [0x41, 'JZ', 'addr'], [0x42, 'JNZ', 'addr'], [0x43, 'JC', 'addr'], [0x44, 'JN', 'addr'],
    [0x45, 'CALL', 'addr'], [0x46, 'RET', 'none'],
    [0x50, 'PUSH', 'a'], [0x51, 'PUSH', 'b'], [0x52, 'POP', 'a'], [0x53, 'POP', 'b'],
    [0x60, 'IN', 'port'], [0x61, 'OUT', 'port'],
    [0x70, 'EI', 'none'], [0x71, 'DI', 'none'], [0x72, 'IRET', 'none'],
];

/** Modes whose instruction has a second byte. */
export const OPERAND_MODES = ['imm', 'dir', 'addr', 'port'];

/** Address of the first interrupt vector; interrupt n has its vector at VECTORS + n. */
export const VECTORS = 0xF0;

/** The stack pointer after reset. */
export const STACK_TOP = 0xEF;

/** Interrupt sources by number. */
export const IRQ = ['timer', 'keyboard', 'button'];

export const PORTS = {keyData: 0, keyStatus: 1, screen: 2, timer: 4, button: 5};

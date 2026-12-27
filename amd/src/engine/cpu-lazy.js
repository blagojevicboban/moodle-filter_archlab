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
 * The ARC-8 machine with its devices and interrupts. The PHP twin is qtype_archlab\local\engine\cpu; both are tested
 * with tests/fixtures/cpu-vectors.json.
 *
 * Each step records its micro-operations, for the animation of the Von Neumann model.
 *
 * @module     filter_archlab/engine/cpu-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* eslint-disable no-bitwise */

import {INSTRUCTIONS, OPERAND_MODES, VECTORS, STACK_TOP, IRQ, PORTS} from './isa-lazy';
import {addFlags, subFlags} from './u32-lazy';

const DECODE = new Map(INSTRUCTIONS.map(([opcode, name, mode]) => [opcode, {name, mode}]));

/**
 * The flags as a byte: Z, N, C, V, I from bit 0.
 *
 * @param {Object} flags
 * @returns {number}
 */
export const flagByte = (flags) => flags.z | (flags.n << 1) | (flags.c << 2) | (flags.v << 3) | (flags.i << 4);

/**
 * A machine after reset.
 *
 * @param {number[]} bytes 256 bytes of memory
 * @param {{timer: number, events: Array}} options events: {at, device: 'key'|'button', value}
 * @returns {Object}
 */
export const createMachine = (bytes, {timer = 0, events = []} = {}) => ({
    memory: bytes.slice(),
    a: 0,
    b: 0,
    pc: 0,
    sp: STACK_TOP,
    ir: 0,
    mar: 0,
    mdr: 0,
    flags: {z: 0, n: 0, c: 0, v: 0, i: 0},
    halted: false,
    fault: false,
    count: 0,
    output: [],
    keys: [],
    button: 0,
    pending: IRQ.map(() => false),
    timer,
    timerBase: 0,
    events: events.map((e, order) => ({...e, order})).sort((a, b) => a.at - b.at || a.order - b.order),
    interrupts: [],
});

/**
 * Hand over the events that are due.
 *
 * @param {Object} m
 */
const deliver = (m) => {
    while (m.events.length && m.events[0].at <= m.count) {
        const event = m.events.shift();
        if (event.device === 'key') {
            m.keys.push((event.value || 0) & 255);
            m.pending[IRQ.indexOf('keyboard')] = true;
        } else {
            m.button = 1;
            m.pending[IRQ.indexOf('button')] = true;
        }
    }
};

/**
 * Operations of one step on the buses, with the trace of what they do.
 *
 * @param {Object} m
 * @param {Array} micro
 * @returns {Object}
 */
const buses = (m, micro) => {
    const note = (phase, text, bus) => micro.push({phase, text, bus});
    const read = (phase, from, address) => {
        m.mar = address;
        note(phase, `MAR ← ${from}`, 'address');
        m.mdr = m.memory[address];
        note(phase, 'MDR ← M[MAR]', 'data');
        return m.mdr;
    };
    const write = (phase, from, address, value) => {
        m.mar = address;
        note(phase, `MAR ← ${from}`, 'address');
        m.mdr = value;
        m.memory[address] = value;
        note(phase, 'M[MAR] ← MDR', 'data');
    };
    return {
        note,
        read,
        write,
        push: (phase, value) => {
            write(phase, 'SP', m.sp, value);
            m.sp = (m.sp - 1) & 255;
            note(phase, 'SP ← SP − 1', null);
        },
        pop: (phase) => {
            m.sp = (m.sp + 1) & 255;
            note(phase, 'SP ← SP + 1', null);
            return read(phase, 'SP', m.sp);
        },
    };
};

/**
 * Enter the interrupt with the lowest number that waits.
 *
 * @param {Object} m
 * @param {number} number
 * @returns {{irq: number, micro: Array}}
 */
const interrupt = (m, number) => {
    const micro = [];
    const bus = buses(m, micro);
    m.pending[number] = false;
    const entry = {number, returnPc: m.pc, flags: flagByte(m.flags)};
    bus.note('interrupt', `IRQ ${number}`, 'control');
    bus.push('interrupt', m.pc);
    bus.push('interrupt', flagByte(m.flags));
    m.flags.i = 0;
    bus.note('interrupt', 'I ← 0', 'control');
    entry.sp = m.sp;
    m.pc = bus.read('interrupt', `0x${(VECTORS + number).toString(16).toUpperCase()}`, VECTORS + number);
    bus.note('interrupt', 'PC ← MDR', null);
    m.interrupts.push(entry);
    return {irq: number, micro};
};

const setZN = (m, value) => {
    m.flags.z = value === 0 ? 1 : 0;
    m.flags.n = value >> 7;
    return value;
};

const arithmetic = (m, op, a, b) => {
    const r = op(a, b, 8);
    m.flags.c = r.carry;
    m.flags.v = r.overflow;
    return setZN(m, r.result);
};

const logic = (m, value) => {
    m.flags.c = 0;
    m.flags.v = 0;
    return setZN(m, value);
};

/**
 * The second operand of an ALU instruction: B, an immediate, or a byte of memory.
 *
 * @param {Object} m
 * @param {Object} bus
 * @param {number} v
 * @param {string} mode
 * @returns {number}
 */
const source = (m, bus, v, mode) => {
    if (mode === 'b') {
        return m.b;
    }
    return mode === 'dir' ? bus.read('execute', 'IR', v) : v;
};

const step1 = (m, op, value) => {
    const r = op(value, 1, 8);
    m.flags.v = r.overflow;
    return setZN(m, r.result);
};

/** What every mnemonic does; v is the operand (an immediate, or the address) and mode its addressing mode. */
const EXECUTE = {
    HLT: (m) => {
        m.halted = true;
    },
    NOP: () => undefined,
    LDA: (m, bus, v, mode) => {
        if (mode === 'imm') {
            m.a = v;
        } else {
            m.a = bus.read('execute', mode === 'ind' ? 'B' : 'IR', mode === 'ind' ? m.b : v);
        }
    },
    LDB: (m, bus, v, mode) => {
        m.b = mode === 'imm' ? v : bus.read('execute', 'IR', v);
    },
    STA: (m, bus, v, mode) => bus.write('execute', mode === 'ind' ? 'B' : 'IR', mode === 'ind' ? m.b : v, m.a),
    TAB: (m) => {
        m.b = m.a;
    },
    TBA: (m) => {
        m.a = m.b;
    },
    ADD: (m, bus, v, mode) => {
        m.a = arithmetic(m, addFlags, m.a, source(m, bus, v, mode));
    },
    SUB: (m, bus, v, mode) => {
        m.a = arithmetic(m, subFlags, m.a, source(m, bus, v, mode));
    },
    CMP: (m, bus, v, mode) => {
        arithmetic(m, subFlags, m.a, source(m, bus, v, mode));
    },
    AND: (m, bus, v, mode) => {
        m.a = logic(m, m.a & (mode === 'b' ? m.b : v));
    },
    OR: (m, bus, v, mode) => {
        m.a = logic(m, m.a | (mode === 'b' ? m.b : v));
    },
    XOR: (m, bus, v, mode) => {
        m.a = logic(m, m.a ^ (mode === 'b' ? m.b : v));
    },
    NOT: (m) => {
        m.a = logic(m, (~m.a) & 255);
    },
    SHL: (m) => {
        m.flags.c = m.a >> 7;
        m.flags.v = 0;
        m.a = setZN(m, (m.a << 1) & 255);
    },
    SHR: (m) => {
        m.flags.c = m.a & 1;
        m.flags.v = 0;
        m.a = setZN(m, m.a >> 1);
    },
    INC: (m, bus, v, mode) => {
        m[mode] = step1(m, addFlags, m[mode]);
    },
    DEC: (m, bus, v, mode) => {
        m[mode] = step1(m, subFlags, m[mode]);
    },
    JMP: (m, bus, v) => {
        m.pc = v;
    },
    JZ: (m, bus, v) => {
        m.pc = m.flags.z ? v : m.pc;
    },
    JNZ: (m, bus, v) => {
        m.pc = m.flags.z ? m.pc : v;
    },
    JC: (m, bus, v) => {
        m.pc = m.flags.c ? v : m.pc;
    },
    JN: (m, bus, v) => {
        m.pc = m.flags.n ? v : m.pc;
    },
    CALL: (m, bus, v) => {
        bus.push('execute', m.pc);
        m.pc = v;
    },
    RET: (m, bus) => {
        m.pc = bus.pop('execute');
    },
    PUSH: (m, bus, v, mode) => bus.push('execute', m[mode]),
    POP: (m, bus, v, mode) => {
        m[mode] = bus.pop('execute');
    },
    IN: (m, bus, v) => {
        if (v === PORTS.keyData) {
            m.a = m.keys.length ? m.keys.shift() : 0;
        } else if (v === PORTS.keyStatus) {
            m.a = m.keys.length ? 1 : 0;
        } else if (v === PORTS.button) {
            m.a = m.button;
            m.button = 0;
        } else {
            m.a = 0;
        }
        bus.note('execute', `A ← port ${v}`, 'data');
    },
    OUT: (m, bus, v) => {
        if (v === PORTS.screen) {
            m.output.push(m.a);
        } else if (v === PORTS.timer) {
            m.timer = m.a;
            m.timerBase = m.count;
        }
        bus.note('execute', `port ${v} ← A`, 'data');
    },
    EI: (m) => {
        m.flags.i = 1;
    },
    DI: (m) => {
        m.flags.i = 0;
    },
    IRET: (m, bus) => {
        const f = bus.pop('execute');
        m.flags = {z: f & 1, n: (f >> 1) & 1, c: (f >> 2) & 1, v: (f >> 3) & 1, i: (f >> 4) & 1};
        m.pc = bus.pop('execute');
    },
};

/**
 * Do one instruction, or enter a waiting interrupt.
 *
 * @param {Object} m machine
 * @returns {{irq: ?number, micro: Array, text: string, address: number}|null} null when the machine stands
 */
export const step = (m) => {
    if (m.halted) {
        return null;
    }
    deliver(m);
    const waiting = m.pending.indexOf(true);
    if (m.flags.i && waiting >= 0) {
        return interrupt(m, waiting);
    }
    const micro = [];
    const bus = buses(m, micro);
    const address = m.pc;
    m.ir = bus.read('fetch', 'PC', m.pc);
    bus.note('fetch', 'IR ← MDR', null);
    m.pc = (m.pc + 1) & 255;
    bus.note('fetch', 'PC ← PC + 1', null);
    const instruction = DECODE.get(m.ir);
    if (!instruction) {
        m.halted = true;
        m.fault = true;
        return {irq: null, micro, text: '?', address};
    }
    const {name, mode} = instruction;
    bus.note('decode', name, 'control');
    let operand = 0;
    if (OPERAND_MODES.includes(mode)) {
        operand = bus.read('decode', 'PC', m.pc);
        m.pc = (m.pc + 1) & 255;
        bus.note('decode', 'PC ← PC + 1', null);
    }
    m.count += 1;
    EXECUTE[name](m, bus, operand, mode);
    bus.note('execute', name, 'control');
    if (m.timer > 0 && m.count > m.timerBase && (m.count - m.timerBase) % m.timer === 0) {
        m.pending[IRQ.indexOf('timer')] = true;
    }
    return {irq: null, micro, text: format(name, mode, operand), address};
};

/**
 * An instruction as text.
 *
 * @param {string} name
 * @param {string} mode
 * @param {number} operand
 * @returns {string}
 */
export const format = (name, mode, operand) => {
    const hex = `0x${operand.toString(16).toUpperCase().padStart(2, '0')}`;
    const operands = {none: '', imm: `#${operand}`, dir: hex, addr: hex, port: String(operand), ind: '[B]', a: 'A', b: 'B'};
    return `${name} ${operands[mode]}`.trim();
};

/**
 * Run until the machine halts or the limit of steps is reached.
 *
 * @param {Object} m
 * @param {number} limit
 * @returns {string} halted, fault or limit
 */
export const run = (m, limit) => {
    // A step is an instruction or an interrupt entry; both count, so that the run always ends.
    for (let i = 0; i < limit && !m.halted; i++) {
        step(m);
    }
    if (m.fault) {
        return 'fault';
    }
    return m.halted ? 'halted' : 'limit';
};

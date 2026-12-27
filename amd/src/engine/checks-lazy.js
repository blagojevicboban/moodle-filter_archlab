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
 * The `cpu_run` and `irq_trace` checks. Their PHP twins in qtype_archlab are tested with the same vectors.
 *
 * @module     filter_archlab/engine/checks-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* eslint-disable no-bitwise */

import {assemble} from './asm-lazy';
import {createMachine, run, step} from './cpu-lazy';
import {parseNumber} from './numbers-lazy';

/** The steps of the interrupt mechanism, in their order. */
export const IRQ_STEPS = ['finish', 'save_pc', 'save_flags', 'disable', 'vector', 'handler', 'restore_flags', 'restore_pc',
    'resume'];

/** The most steps a check may run. */
export const MAX_STEPS = 100000;

/**
 * Run a program on one test: memory set before the start and keys that wait at the start.
 *
 * @param {number[]} bytes
 * @param {{memory: ?Object, keys: ?string}} test
 * @param {number} limit
 * @returns {{status: string, machine: Object}}
 */
const runTest = (bytes, test, limit) => {
    const memory = bytes.slice();
    Object.entries(test.memory || {}).forEach(([address, value]) => {
        memory[Number(address)] = value & 255;
    });
    const events = Array.from(test.keys || '').map((char) => ({at: 0, device: 'key', value: char.charCodeAt(0)}));
    const machine = createMachine(memory, {events});
    return {status: run(machine, limit), machine};
};

/**
 * What a test compares.
 *
 * @param {Object} machine
 * @param {{a: ?boolean, b: ?boolean, output: ?boolean, memory: ?number[]}} watch
 * @returns {string}
 */
const observed = (machine, watch) => JSON.stringify([
    watch.a ? machine.a : null,
    watch.b ? machine.b : null,
    watch.output ? machine.output : null,
    (watch.memory || []).map((address) => machine.memory[address]),
]);

/**
 * Grade a program: on every test it must halt and leave what the model solution leaves.
 *
 * @param {Object} config solution, watch, tests, maxSteps, maxBytes
 * @param {{program: ?string}} response
 * @returns {{right: number, total: number, error: ?string, line: ?number}}
 */
export const checkCpuRun = (config, response) => {
    const tests = config.tests && config.tests.length ? config.tests : [{}];
    const total = tests.length;
    const limit = Math.min(config.maxSteps || 1000, MAX_STEPS);
    const solution = assemble(config.solution);
    const program = assemble(response.program);
    if (solution.errors.length) {
        return {right: 0, total, error: 'solution'};
    }
    if (program.errors.length) {
        return {right: 0, total, error: program.errors[0].code, line: program.errors[0].line};
    }
    if (config.maxBytes && program.size > config.maxBytes) {
        return {right: 0, total, error: 'size'};
    }
    const right = tests.filter((test) => {
        const expected = runTest(solution.bytes, test, limit);
        const got = runTest(program.bytes, test, limit);
        return got.status === 'halted' && observed(got.machine, config.watch) === observed(expected.machine, config.watch);
    }).length;
    return {right, total};
};

/**
 * The first interrupt a program takes.
 *
 * @param {Object} config program, timer, events, maxSteps
 * @returns {{number: number, returnPc: number, flags: number, sp: number}|null}
 */
export const firstInterrupt = (config) => {
    const program = assemble(config.program);
    if (program.errors.length) {
        return null;
    }
    const machine = createMachine(program.bytes, {timer: config.timer || 0, events: config.events || []});
    const limit = Math.min(config.maxSteps || 1000, MAX_STEPS);
    for (let i = 0; i < limit && !machine.halted && !machine.interrupts.length; i++) {
        step(machine);
    }
    return machine.interrupts[0] || null;
};

/**
 * Grade the answers about an interrupt: the order of its steps and what is on the stack in the handler.
 *
 * @param {Object} config program, timer, events, asks: {order, pc, flags, sp}
 * @param {{order: ?string, pc: ?string, flags: ?string, sp: ?string}} response order: step ids with commas
 * @returns {{right: number, total: number}}
 */
export const checkIrqTrace = (config, response) => {
    const asks = ['order', 'pc', 'flags', 'sp'].filter((key) => config.asks && config.asks[key]);
    const total = Math.max(asks.length, 1);
    const entry = firstInterrupt(config);
    if (!entry) {
        return {right: 0, total};
    }
    const expected = {pc: entry.returnPc, flags: entry.flags, sp: entry.sp};
    const right = asks.filter((key) => {
        if (key === 'order') {
            return response.order === IRQ_STEPS.join(',');
        }
        const text = typeof response[key] === 'string' ? response[key].trim() : '';
        const base = {'0x': 16, '0b': 2}[text.slice(0, 2).toLowerCase()] || 10;
        const number = parseNumber(text, base);
        return !!number && number.value === expected[key];
    }).length;
    return {right, total};
};

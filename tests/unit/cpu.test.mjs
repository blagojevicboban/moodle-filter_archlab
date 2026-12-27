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
 * Tests of the ARC-8 assembler, machine, checks and of the data transfer model.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assemble} from '../../amd/src/engine/asm-lazy.js';
import {createMachine, step, run, flagByte} from '../../amd/src/engine/cpu-lazy.js';
import {INSTRUCTIONS} from '../../amd/src/engine/isa-lazy.js';
import {checkCpuRun, checkIrqTrace, firstInterrupt, IRQ_STEPS} from '../../amd/src/engine/checks-lazy.js';
import {transferCost} from '../../amd/src/engine/transfer-lazy.js';
import {PRESETS} from '../../amd/src/presets-lazy.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/cpu-vectors.json', import.meta.url)));
const preset = (id) => PRESETS.find((p) => p.preset === id).scene;
const start = (source, options) => {
    const program = assemble(source);
    assert.deepEqual(program.errors, [], source);
    return createMachine(program.bytes, options);
};
const finish = (source, options) => {
    const m = start(source, options);
    assert.equal(run(m, 2000), 'halted', source);
    return m;
};
const text = (m) => String.fromCharCode(...m.output);

test('every opcode is different and every mnemonic and mode is one opcode', () => {
    assert.equal(new Set(INSTRUCTIONS.map((i) => i[0])).size, INSTRUCTIONS.length);
    assert.equal(new Set(INSTRUCTIONS.map((i) => `${i[1]} ${i[2]}`)).size, INSTRUCTIONS.length);
});

test('every instruction can be run', () => {
    INSTRUCTIONS.forEach(([opcode, name]) => {
        const m = createMachine([opcode, 0, ...new Array(254).fill(0)]);
        assert.equal(step(m).text.split(' ')[0], name);
        assert.equal(m.fault, false);
    });
    const m = createMachine([0xFF, ...new Array(255).fill(0)]);
    assert.equal(run(m, 5), 'fault');
});

test('the assembler reports line and reason', () => {
    const errors = (s) => assemble(s).errors.map((e) => `${e.line}:${e.code}`);
    assert.deepEqual(errors('NOP\nFOO\nLDA #999\nJMP x'), ['2:unknown', '3:range', '4:label_unknown']);
    assert.deepEqual(errors('a:\na:'), ['2:label_duplicate']);
    assert.deepEqual(errors('NOP\n.org 0\nHLT'), ['3:overlap']);
    assert.deepEqual(errors('STA #1'), ['1:operand']);
    assert.deepEqual(errors('x'.repeat(4001)), ['0:too_long']);
    assert.deepEqual(assemble("LDA #';' ; c").bytes.slice(0, 2), [0x10, 59]);
    assert.deepEqual(assemble(".byte ',', -1").bytes.slice(0, 2), [44, 255]);
});

test('the example programs do what they say', () => {
    assert.deepEqual(finish(preset('cpu-sum').program).output, [50]);
    assert.equal(text(finish(preset('cpu-countdown').program)), '9876543210');
    assert.equal(text(finish(preset('cpu-echo').program, {events: preset('cpu-echo').events})), 'Hi.');
    const timer = finish(preset('cpu-irq-timer').program);
    assert.ok(timer.interrupts.length >= 3);
    assert.ok(timer.output[0] >= 3);
    const button = finish(preset('cpu-irq-button').program, {events: [{at: 5, device: 'button'}, {at: 40, device: 'button'}]});
    assert.equal(text(button), '**');
});

test('flags, stack and subroutines', () => {
    const m = finish('LDA #127\nADD #1\nHLT');
    assert.equal(flagByte(m.flags), 0b1010);
    assert.equal(finish('LDA #0\nSUB #1\nHLT').flags.c, 1);
    assert.equal(finish('LDA #129\nSHL\nHLT').flags.c, 1);
    const s = finish('CALL f\nHLT\nf: LDA #7\nPUSH A\nPOP B\nRET');
    assert.deepEqual([s.a, s.b, s.pc, s.sp], [7, 7, 3, 0xEF]);
});

test('an interrupt saves PC and flags, disables, and IRET restores them', () => {
    const source = '.vector 1, h\nEI\nLDA #0\nSUB #1\nw: JMP w\nh: IN 0\nIRET';
    const events = [{at: 3, device: 'key', value: 65}];
    const entry = firstInterrupt({program: source, events});
    assert.deepEqual(entry, {number: 1, returnPc: 5, flags: 0b10110, sp: 0xED});
    const m = start(source, {events});
    for (let i = 0; i < 4; i++) {
        step(m);
    }
    assert.equal(m.flags.i, 0);
    assert.deepEqual([m.memory[0xEF], m.memory[0xEE]], [5, 0b10110]);
    step(m);
    step(m);
    assert.deepEqual([m.pc, m.sp, flagByte(m.flags), m.a], [5, 0xEF, 0b10110, 65]);
});

test('an interrupt waits while interrupts are disabled', () => {
    const m = start('.vector 2, h\nNOP\nNOP\nEI\nHLT\nh: LDA #9\nIRET', {events: [{at: 0, device: 'button'}]});
    step(m);
    step(m);
    assert.equal(m.interrupts.length, 0);
    step(m);
    assert.equal(step(m).irq, 2);
});

test('a step records the micro-operations of fetch, decode and execute', () => {
    const m = start('LDA 5\nHLT\n.org 5\n.byte 9');
    const {micro, text: shown} = step(m);
    assert.equal(shown, 'LDA 0x05');
    assert.deepEqual(micro.map((o) => o.text), ['MAR ← PC', 'MDR ← M[MAR]', 'IR ← MDR', 'PC ← PC + 1', 'LDA', 'MAR ← PC',
        'MDR ← M[MAR]', 'PC ← PC + 1', 'MAR ← IR', 'MDR ← M[MAR]', 'LDA']);
    assert.equal(m.a, 9);
});

test('the checks', () => {
    vectors.cpuRun.forEach(({config, program, result}) => assert.deepEqual(checkCpuRun(config, {program}), result));
    assert.deepEqual(vectors.cpuRun.map((c) => c.result.right), [3, 3, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0]);
    vectors.irqTrace.forEach(({config, response, result}) => assert.deepEqual(checkIrqTrace(config, response), result));
    assert.deepEqual(vectors.irqTrace.slice(3).map((c) => c.result.right), [3, 3, 0, 0]);
    assert.equal(vectors.irqTrace[0].result.right >= 1, true);
    assert.equal(IRQ_STEPS.length, 9);
});

test('data transfer: DMA frees the processor the most', () => {
    const [programmed, interrupt, dma] = transferCost({bytes: 16, period: 100, isr: 10, setup: 20});
    assert.deepEqual([programmed.total, programmed.free], [1601, 0]);
    assert.deepEqual([interrupt.total, interrupt.busy], [1610, 160]);
    assert.deepEqual([dma.total, dma.busy, dma.percent], [1630, 46, 3]);
    assert.equal(transferCost({bytes: 4, period: 2, isr: 10, setup: 0})[1].total, 42);
});

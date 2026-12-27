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
 * Writes cpu-vectors.json: the final state of programs and the results of checks, as the JavaScript engine computes
 * them, so that the PHP engine can be compared with it. What the engine should compute is tested in unit/cpu.test.mjs.
 *
 * Run: node --import ./tests/register.mjs tests/fixtures/make-cpu-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import {assemble} from '../../amd/src/engine/asm-lazy.js';
import {createMachine, run, flagByte} from '../../amd/src/engine/cpu-lazy.js';
import {INSTRUCTIONS} from '../../amd/src/engine/isa-lazy.js';
import {checkCpuRun, checkIrqTrace, IRQ_STEPS} from '../../amd/src/engine/checks-lazy.js';
import {PRESETS} from '../../amd/src/presets-lazy.js';

const digest = (m, status) => ({
    status, a: m.a, b: m.b, pc: m.pc, sp: m.sp, flags: flagByte(m.flags), count: m.count, output: m.output,
    memory: m.memory.reduce((sum, v, i) => (sum + v * (i + 1)) % 4294967296, 0),
    interrupts: m.interrupts.map((e) => [e.number, e.returnPc, e.flags, e.sp]),
});

// Assembler: sources and what they give.
const sources = [
    'LDA #5\nSTA 200\nHLT', '  lda #0x1F ; comment\n\tadd #-1\n out 2\nhlt', "LDA #';' ; a semicolon\nOUT 2",
    ".byte 1, ',', 0b11, -1\nstart: JMP start", '.org 0x10\nx: .byte x\n.vector 1, x', 'LDA [ b ]\nSTA [B]\nINC\nDEC b\nPUSH a\nPOP B',
    'FOO 1', 'LDA', 'LDA #256', 'LDA #-129', 'JMP nowhere', 'a: NOP\na: NOP', '.org 300', '.org 255\nLDA #1',
    'NOP\n.org 0\nHLT', '.vector 3, 0', '.vector 0', 'IN B', 'ADD', 'STA #1', "LDA 'ab'", 'x'.repeat(4001), '', ';', 'LDA \r#1', 'NOP\rHLT', '\u017fta 1', 'nop ; a\u2028b\r', 'x: .BYTE -0, -128, \'a\'\n.Org 0X20\njmp x',
];
const asm = sources.map((source) => {
    const r = assemble(source);
    return {source, errors: r.errors, size: r.size, bytes: r.errors.length ? [] : r.bytes};
});

// Programs: the presets, and random memories made of mostly valid opcodes.
const programs = PRESETS.filter((p) => p.module === 'cpu' && p.scene.program).map((p) => {
    const {program, timer = 0, events = []} = p.scene;
    const bytes = assemble(program).bytes;
    const m = createMachine(bytes, {timer, events});
    return {bytes, timer, events, limit: 2000, expect: digest(m, run(m, 2000))};
});
let state = 2463534242n;
const random = (n) => {
    state = BigInt.asUintN(32, state ^ (state << 13n));
    state = BigInt.asUintN(32, state ^ (state >> 17n));
    state = BigInt.asUintN(32, state ^ (state << 5n));
    return Number(state % BigInt(n));
};
for (let i = 0; i < 300; i++) {
    const bytes = Array.from({length: 256}, () => (random(4) ? INSTRUCTIONS[1 + random(INSTRUCTIONS.length - 1)][0]
        : random(256)));
    const timer = random(2) ? 3 + random(20) : 0;
    const events = [{at: random(30), device: 'key', value: random(256)}, {at: random(30), device: 'button'},
        {at: random(60), device: 'key', value: random(256)}];
    // Interrupts are switched on at the start of every other program.
    if (i % 2) {
        bytes[0] = 0x70;
    }
    const m = createMachine(bytes, {timer, events});
    programs.push({bytes, timer, events, limit: 200, expect: digest(m, run(m, 200))});
}

// Checks.
const cpuRun = [];
const solution = 'LDA 200\nADD 201\nSTA 202\nOUT 2\nHLT';
const config = {solution, watch: {output: true, memory: [202]}, maxSteps: 100,
    tests: [{memory: {200: 2, 201: 3}}, {memory: {200: 250, 201: 10}}, {memory: {200: 0, 201: 0}}]};
const grade = (c, program) => cpuRun.push({config: c, program, result: checkCpuRun(c, {program})});
[solution, 'LDA 201\nLDB 200\nADD B\nOUT 2\nSTA 202\nHLT', 'LDA #5\nOUT 2\nSTA 202\nHLT', 'LDA 200\nOUT 2\nSTA 202\nHLT',
    'loop: JMP loop', 'BAD', '', null].forEach((program) => grade(config, program));
grade({...config, maxBytes: 6}, solution);
grade({...config, solution: 'BAD'}, solution);
grade({solution: 'IN 0\nOUT 2\nIN 0\nOUT 2\nHLT', watch: {a: true, b: true, output: true}, tests: [{keys: 'ok'}]},
    'IN 0\nOUT 2\nIN 0\nOUT 2\nHLT');
grade({solution: 'HLT', watch: {a: true}}, 'LDA #1\nHLT');

const irqTrace = [];
const irq = PRESETS.find((p) => p.preset === 'cpu-irq-timer').scene;
const irqConfig = {program: irq.program, timer: irq.timer || 0, events: irq.events || [],
    asks: {order: true, pc: true, flags: true, sp: true}};
const answer = (c, response) => irqTrace.push({config: c, response, result: checkIrqTrace(c, response)});
const keyed = {program: '.vector 1, h\nEI\nLDA #0\nSUB #1\nw: JMP w\nh: IRET', events: [{at: 3, device: 'key', value: 65}],
    asks: {order: false, pc: true, flags: true, sp: true}};
[{order: IRQ_STEPS.join(','), pc: '0', flags: '0', sp: '0'}, {order: 'finish', pc: 'x'}, {}].forEach((r) => answer(irqConfig, r));
[{pc: '5', flags: '0b10110', sp: '0xED'}, {pc: '0x05', flags: '22', sp: '237'}, {pc: '-5', flags: '', sp: null}]
    .forEach((r) => answer(keyed, r));
answer({program: 'HLT', asks: {pc: true}}, {pc: '0'});

writeFileSync(new URL('cpu-vectors.json', import.meta.url), `${JSON.stringify({asm, programs, cpuRun, irqTrace})}\n`);
process.stdout.write(`${asm.length} sources, ${programs.length} programs, ${cpuRun.length + irqTrace.length} checks\n`);

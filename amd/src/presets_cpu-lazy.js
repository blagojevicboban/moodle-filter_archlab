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
 * Ready exercises of the processor, interrupts and data transfer. Pure data without Moodle imports.
 *
 * @module     filter_archlab/presets_cpu-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const exercise = (id, scene, practice = false) => ({
    schema: 'archlab-v1', module: 'cpu', preset: id, scene, constraints: {practice},
});

const lines = (...list) => list.join('\n');

export default [
    exercise('cpu-sum', {tool: 'run', program: lines(
        '; Add the numbers of the list and show the sum.',
        '        LDB #list',
        'loop:   LDA [B]',
        '        ADD sum',
        '        STA sum',
        '        INC B',
        '        LDA count',
        '        DEC',
        '        STA count',
        '        JNZ loop',
        '        LDA sum',
        '        OUT 2          ; screen',
        '        HLT',
        'count:  .byte 5',
        'sum:    .byte 0',
        'list:   .byte 3, 8, 12, 20, 7',
    )}),
    exercise('cpu-countdown', {tool: 'run', program: lines(
        "        LDA #'9'",
        'loop:   OUT 2          ; screen',
        '        DEC',
        "        CMP #'0'",
        '        JNZ loop',
        '        OUT 2',
        '        HLT',
    )}),
    exercise('cpu-echo', {tool: 'run', events: [
        {at: 10, device: 'key', value: 72}, {at: 25, device: 'key', value: 105}, {at: 40, device: 'key', value: 46},
    ], program: lines(
        '; Programmed input and output: ask the keyboard until a character is there.',
        'wait:   IN 1           ; keyboard status',
        '        CMP #0',
        '        JZ wait',
        '        IN 0           ; keyboard data',
        '        OUT 2          ; screen',
        "        CMP #'.'",
        '        JNZ wait',
        '        HLT',
    )}),
    exercise('cpu-irq-timer', {tool: 'irq', program: lines(
        '        .vector 0, tick',
        '        LDA #8',
        '        OUT 4          ; the timer interrupts every 8 instructions',
        '        EI',
        'wait:   LDA ticks',
        '        CMP #3',
        '        JC wait',
        '        DI',
        '        OUT 2',
        '        HLT',
        'tick:   PUSH A',
        '        LDA ticks',
        '        INC',
        '        STA ticks',
        '        POP A',
        '        IRET',
        'ticks:  .byte 0',
    )}, true),
    exercise('cpu-irq-button', {tool: 'irq', program: lines(
        '; Press the button twice.',
        '        .vector 2, pressed',
        '        EI',
        'wait:   LDA count',
        '        CMP #2',
        '        JC wait',
        '        HLT',
        'pressed: PUSH A',
        "        LDA #'*'",
        '        OUT 2',
        '        LDA count',
        '        INC',
        '        STA count',
        '        POP A',
        '        IRET',
        'count:  .byte 0',
    )}),
    exercise('cpu-transfer', {tool: 'transfer', bytes: 16, period: 100, isr: 10, setup: 20}),
];

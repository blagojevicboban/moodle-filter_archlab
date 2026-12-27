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
 * The processor workspace: write a program, run it by micro-operations, instructions or at once, press the devices;
 * the order of the steps of an interrupt; and the ways of data transfer.
 *
 * @module     filter_archlab/modules/cpu-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {loadStrings} from '../strings-lazy';
import {assemble} from '../engine/asm-lazy';
import {createMachine, step} from '../engine/cpu-lazy';
import {IRQ_STEPS} from '../engine/checks-lazy';
import {transferCost} from '../engine/transfer-lazy';
import {IRQ} from '../engine/isa-lazy';
import {draw} from '../ui/cpu_diagram-lazy';

const RUN_LIMIT = 10000;

const KEYS = [
    'asm_label_duplicate', 'asm_label_unknown', 'asm_operand', 'asm_overlap', 'asm_range', 'asm_too_long', 'asm_unknown',
    'button_assemble', 'button_check', 'button_down', 'button_micro', 'button_press', 'button_run', 'button_step',
    'button_up', 'check_result', 'cpu_alu', 'cpu_cu', 'cpu_io', 'cpu_name', 'head_busy', 'head_free', 'head_method',
    'head_percent', 'head_total', 'input_bytes', 'input_isr', 'input_key', 'input_period', 'input_program', 'input_setup',
    'irq_disable', 'irq_finish', 'irq_handler', 'irq_order', 'irq_restore_flags', 'irq_restore_pc', 'irq_resume',
    'irq_save_flags', 'irq_save_pc', 'irq_vector', 'line_error', 'memory_table', 'method_dma', 'method_interrupt',
    'method_programmed', 'bus_address', 'bus_control', 'bus_data', 'screen', 'state_fault', 'state_halted',
    'state_interrupt', 'state_limit', 'state_ready', 'transfer_table',
];

const DEFAULT_TRANSFER = {bytes: 16, period: 100, isr: 10, setup: 20};

let counter = 0;

const hex = (value) => value.toString(16).toUpperCase().padStart(2, '0');

/**
 * The table of the three ways of transfer.
 *
 * @param {HTMLElement} element
 * @param {Object} scene
 * @param {string} title
 * @param {Function} str
 * @param {Object} [options]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>} the state as a flat object of strings and booleans
 */
const transfer = async(element, scene, title, str, options) => {
    const {state: restored = null, onChange: notify = () => null} = options;
    const id = ++counter;
    const params = {...DEFAULT_TRANSFER};
    const limits = {bytes: [1, 64], period: [1, 1000], isr: [1, 100], setup: [0, 100]};
    Object.keys(params).forEach((name) => {
        params[name] = scene[name] === undefined ? params[name] : scene[name];
        const value = Number(restored?.[name]);
        if (Number.isInteger(value) && value >= limits[name][0] && value <= limits[name][1]) {
            params[name] = value;
        }
    });
    const render = async() => {
        const results = transferCost(params);
        const longest = Math.max(...results.map((r) => r.total));
        const {html, js} = await Templates.renderForPromise('filter_archlab/transfer_output', {
            caption: str('transfer_table'),
            headers: ['head_method', 'head_total', 'head_busy', 'head_free', 'head_percent'].map((k) => str(k)),
            rows: results.map((r) => ({
                name: str(`method_${r.method}`), total: r.total, busy: r.busy, free: r.free, percent: `${r.percent} %`,
                width: Math.max(1, Math.round(r.total * 100 / longest)), share: Math.round(r.busy * 100 / r.total),
            })),
        });
        await Templates.replaceNodeContents(element.querySelector('[data-region="output"]'), html, js);
    };
    const {html, js} = await Templates.renderForPromise('filter_archlab/transfer', {
        title,
        fields: Object.keys(params).map((name) => ({
            name, id: `filter-archlab-t${id}-${name}`, label: str(`input_${name}`), value: params[name],
            min: limits[name][0], max: limits[name][1],
        })),
    });
    await Templates.replaceNodeContents(element, html, js);
    element.addEventListener('change', (e) => {
        const name = e.target.dataset.param;
        if (name) {
            const value = Number(e.target.value);
            const [min, max] = limits[name];
            params[name] = Number.isInteger(value) && value >= min && value <= max ? value : params[name];
            e.target.value = params[name];
            render().catch(Notification.exception);
            notify();
        }
    });
    await render();
    return {get: () => Object.fromEntries(Object.entries(params).map(([name, value]) => [name, String(value)]))};
};

/**
 * Build a processor workspace inside an element.
 *
 * @param {HTMLElement} element
 * @param {Object} config a valid cpu scenario
 * @param {string} title
 * @param {Object} [options]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>} the state as a flat object of strings and booleans
 */
export const mount = async(element, config, title, options = {}) => {
    const {state: restored = null, onChange: notify = () => null} = options;
    const str = await loadStrings(KEYS);
    const scene = config.scene || {};
    if (scene.tool === 'transfer') {
        return transfer(element, scene, title, str, options);
    }
    const id = ++counter;
    const irq = scene.tool === 'irq';
    // A fixed mix of the steps, so that the exercise starts the same for everyone.
    let order = IRQ_STEPS.map((s, i) => IRQ_STEPS[(i * 4 + 5) % IRQ_STEPS.length]);
    const kept = String(restored?.order || '').split(',');
    if (IRQ_STEPS.every((step_) => kept.includes(step_)) && kept.length === IRQ_STEPS.length) {
        order = kept;
    }
    const {html, js} = await Templates.renderForPromise('filter_archlab/cpu', {
        title,
        id: `filter-archlab-c${id}`,
        program: typeof restored?.program === 'string' ? restored.program : scene.program || '',
        labels: {
            program: str('input_program'), assemble: str('button_assemble'), micro: str('button_micro'),
            step: str('button_step'), run: str('button_run'), key: str('input_key'), press: str('button_press'),
            screen: str('screen'), memory: str('memory_table'),
        },
        irq: irq ? {title: str('irq_order'), check: str('button_check')} : null,
    });
    await Templates.replaceNodeContents(element, html, js);

    const region = (name) => element.querySelector(`[data-region="${name}"]`);
    const update = draw(region('diagram'), {
        cpu: str('cpu_name'), cu: str('cpu_cu'), alu: str('cpu_alu'), memory: str('memory_table'),
        io: str('cpu_io'), address: str('bus_address'), data: str('bus_data'), control: str('bus_control'),
    });
    const code = element.querySelector('textarea');

    let machine = null;
    let queue = [];
    const cells = [];
    const memory = region('memory');
    for (let row = 0; row < 16; row++) {
        const tr = memory.insertRow();
        const head = document.createElement('th');
        head.scope = 'row';
        head.textContent = `${row.toString(16).toUpperCase()}0`;
        tr.appendChild(head);
        for (let col = 0; col < 16; col++) {
            cells.push(tr.insertCell());
        }
    }

    const show = (operation, status) => {
        update(machine, operation);
        cells.forEach((cell, address) => {
            cell.textContent = hex(machine.memory[address]);
            cell.classList.toggle('filter-archlab-pc', address === machine.pc);
            cell.classList.toggle('filter-archlab-sp', address === machine.sp);
        });
        region('output').textContent = String.fromCharCode(...machine.output);
        region('numbers').textContent = machine.output.join(' ');
        region('status').textContent = status;
    };

    const reset = () => {
        const program = assemble(code.value);
        const errors = region('errors');
        errors.textContent = '';
        program.errors.forEach((error) => {
            const li = document.createElement('li');
            li.textContent = `${str('line_error', error.line)} ${str(`asm_${error.code}`)}`;
            errors.appendChild(li);
        });
        machine = createMachine(program.errors.length ? new Array(256).fill(0) : program.bytes,
            {timer: scene.timer || 0, events: scene.events || []});
        machine.halted = program.errors.length > 0;
        queue = [];
        show(null, program.errors.length ? '' : str('state_ready'));
    };

    const state = (done) => {
        if (machine.fault) {
            return str('state_fault');
        }
        if (machine.halted) {
            return str('state_halted');
        }
        if (done && done.irq !== null) {
            return str('state_interrupt', IRQ[done.irq]);
        }
        return done ? done.text : str('state_ready');
    };

    let last = null;
    const instruction = () => {
        queue = [];
        last = step(machine) || last;
        show(last ? last.micro[last.micro.length - 1] : null, state(last));
    };
    // The registers already hold the values after the instruction; the operations are walked one by one.
    const micro = () => {
        if (!queue.length) {
            const done = step(machine);
            if (!done) {
                return;
            }
            last = done;
            queue = done.micro.slice();
        }
        const operation = queue.shift();
        show(operation, `${state(last)} · ${operation.text}`);
    };
    const runAll = () => {
        queue = [];
        for (let i = 0; i < RUN_LIMIT && !machine.halted; i++) {
            last = step(machine);
        }
        show(null, machine.halted ? state(last) : str('state_limit', RUN_LIMIT));
    };
    const device = (kind, value) => {
        machine.events.unshift({at: machine.count, device: kind, value});
        region('status').textContent = kind === 'key' ? `IRQ 1: ${String.fromCharCode(value)}` : 'IRQ 2';
    };

    const renderOrder = (focus) => {
        const list = region('order');
        list.textContent = '';
        order.forEach((name, index) => {
            const li = document.createElement('li');
            const text = document.createElement('span');
            text.textContent = str(`irq_${name}`);
            li.appendChild(text);
            [['up', -1, '↑'], ['down', 1, '↓']].forEach(([direction, delta, arrow]) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'btn btn-secondary btn-sm';
                button.textContent = arrow;
                button.setAttribute('aria-label', `${str(`button_${direction}`)}: ${str(`irq_${name}`)}`);
                button.dataset.move = delta;
                button.dataset.index = index;
                button.disabled = index + delta < 0 || index + delta >= order.length;
                li.appendChild(button);
            });
            list.appendChild(li);
        });
        if (focus) {
            const button = list.querySelector(`[data-index="${focus.index}"][data-move="${focus.delta}"]:not(:disabled)`)
                || list.querySelector(`[data-index="${focus.index}"]:not(:disabled)`);
            button.focus();
        }
    };

    element.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) {
            return;
        }
        const {action, move, index} = button.dataset;
        if (action === 'assemble') {
            last = null;
            reset();
        } else if (action === 'micro') {
            micro();
        } else if (action === 'step') {
            instruction();
        } else if (action === 'run') {
            runAll();
        } else if (action === 'press') {
            device('button', 0);
        } else if (action === 'order') {
            const right = order.filter((name, i) => name === IRQ_STEPS[i]).length;
            region('score').textContent = str('check_result', `${right} / ${IRQ_STEPS.length}`);
        } else if (move) {
            const from = Number(index);
            const to = from + Number(move);
            [order[from], order[to]] = [order[to], order[from]];
            renderOrder({index: to, delta: Number(move)});
            notify();
        }
    });
    code.addEventListener('input', () => notify());
    element.addEventListener('keydown', (e) => {
        if (e.target.dataset.input === 'key' && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
            const value = e.key.charCodeAt(0);
            if (value < 128) {
                device('key', value);
            }
        }
    });

    if (irq) {
        renderOrder();
    }
    reset();
    return {get: () => (irq ? {program: code.value, order: order.join(',')} : {program: code.value})};
};

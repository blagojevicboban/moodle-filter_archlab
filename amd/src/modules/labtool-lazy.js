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
 * A tool workspace of the memory, processes and files modules: the inputs as text, the tables of the result, and
 * practising them by filling in the cells first.
 *
 * @module     filter_archlab/modules/labtool-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {loadStrings} from '../strings-lazy';
import {matches} from './numbers_model-lazy';
import {renderGantt} from '../ui/gantt_chart-lazy';

/** Every string the three modules use. */
export const KEYS = [
    'access_r', 'access_w', 'access_x', 'algo_fcfs', 'algo_fifo', 'algo_lru', 'algo_opt', 'algo_priority', 'algo_rr',
    'algo_sjf', 'algo_srtf', 'button_check', 'button_show', 'check_result', 'decsep', 'error_chmod', 'error_input',
    'head_address', 'head_arrival', 'head_block', 'head_burst', 'head_end', 'head_finish', 'head_frame', 'head_group',
    'head_octal', 'head_owner', 'head_page', 'head_path', 'head_priority', 'head_process', 'head_result', 'head_set',
    'head_start', 'head_step', 'head_symbolic', 'head_tag', 'head_turnaround', 'head_type', 'head_wait',
    'input_access', 'input_address', 'input_algo', 'input_block', 'input_frames', 'input_lines', 'input_nodes',
    'input_ops', 'input_pageSize', 'input_path', 'input_practice', 'input_procs', 'input_quantum', 'input_refs',
    'input_table', 'input_addresses', 'input_tool', 'input_user', 'input_users', 'input_ways', 'label_access',
    'label_avgturn', 'label_avgwait', 'label_faults', 'label_frame', 'label_hits', 'label_misses', 'label_offset',
    'label_page', 'label_physical', 'label_totalturn', 'label_totalwait', 'table_cache', 'table_gantt', 'table_pagetable',
    'table_paging', 'table_perms', 'table_times', 'tool_cache', 'tool_paging', 'tool_perms', 'tool_schedule',
    'tool_translate', 'word_dir', 'word_fault', 'word_file', 'word_hit', 'word_miss', 'word_no', 'word_yes',
];

let counter = 0;

const optionLabel = (str, name, value) => {
    if (name === 'algo') {
        return str(`algo_${value}`);
    }
    return name === 'access' ? str(`access_${value}`) : String(value);
};

/**
 * Build a tool workspace inside an element.
 *
 * @param {HTMLElement} element
 * @param {Object} config a valid scenario
 * @param {string} title
 * @param {Object} def the tools of the module: tools, defaults, fields, toScene, view
 * @param {Object} [options]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>} the state as a flat object of strings and booleans
 */
export const mountTool = async(element, config, title, def, options = {}) => {
    const {state: restored = null, onChange: notify = () => null} = options;
    const str = await loadStrings(KEYS);
    const scene = config.scene || {};
    const id = ++counter;
    const state = {
        tool: def.tools.includes(scene.tool) ? scene.tool : def.tools[0],
        practice: !!(config.constraints && config.constraints.practice),
        revealed: false,
        params: {},
        cells: [],
    };
    const reset = () => {
        state.params = def.defaults(state.tool, scene.tool === state.tool || def.tools.length === 1 ? scene : null);
    };
    reset();
    if (restored) {
        if (!scene.tool && def.tools.includes(restored.tool)) {
            state.tool = restored.tool;
            reset();
        }
        state.practice = restored.practice === true;
        Object.keys(state.params).forEach((name) => {
            if (typeof restored[name] === 'string') {
                state.params[name] = restored[name];
            }
        });
    }

    const shell = async() => {
        const fields = def.fields(state.tool).map((f) => ({
            name: f.name,
            id: `filter-archlab-${id}-${f.name}`,
            label: str(`input_${f.name}`),
            value: state.params[f.name],
            select: f.kind === 'select',
            area: f.kind === 'area',
            number: f.kind === 'number',
            text: f.kind === 'text',
            rows: f.rows,
            min: f.min,
            max: f.max,
            options: (f.options || []).map((o) => ({id: o, label: optionLabel(str, f.name, o),
                selected: String(o) === String(state.params[f.name])})),
        }));
        const {html, js} = await Templates.renderForPromise('filter_archlab/labtool', {
            title,
            toolid: `filter-archlab-${id}-tool`,
            toollabel: str('input_tool'),
            tools: def.tools.length > 1 && !scene.tool ? {list: def.tools.map((t) => ({id: t, label: str(`tool_${t}`),
                selected: t === state.tool}))} : null,
            fields,
            practiceid: `filter-archlab-${id}-practice`,
            practicelabel: str('input_practice'),
            practice: state.practice,
        });
        await Templates.replaceNodeContents(element, html, js);
    };

    const output = async() => {
        const scenario = def.toScene(state.tool, state.params);
        const hidden = state.practice && !state.revealed;
        const cells = [];
        const cell = (c, label) => {
            if (c.answer && hidden) {
                cells.push(c);
                return {input: true, index: cells.length - 1, label};
            }
            return {value: c.text};
        };
        let context = {error: str('error_input')};
        const model = scenario ? def.view(state.tool, scenario, str, hidden, state.params) : null;
        if (model && model.error) {
            context = {error: model.error};
        } else if (model) {
            context = {
                tables: model.tables.map((t) => ({
                    caption: t.title,
                    headers: t.headers,
                    rows: t.rows.map((row, r) => ({cells: row.map((c, i) => cell(c, `${t.headers[i]} ${r + 1}`))})),
                })),
                results: model.results.map((r) => ({label: r.label, cell: cell(r.cell, r.label)})),
            };
            if (hidden && cells.length) {
                context.buttons = {check: str('button_check'), show: str('button_show')};
            }
        }
        const host = element.querySelector('[data-region="output"]');
        const {html, js} = await Templates.renderForPromise('filter_archlab/numbers_output', context);
        await Templates.replaceNodeContents(host, html, js);
        if (model && model.gantt && model.gantt.length) {
            host.prepend(renderGantt(model.gantt, str('table_gantt')));
        }
        state.cells = cells;
    };

    const check = () => {
        let right = 0;
        element.querySelectorAll('input[data-cell]').forEach((input) => {
            const ok = matches(state.cells[input.dataset.cell], input.value);
            input.classList.toggle('is-valid', ok);
            input.classList.toggle('is-invalid', !ok);
            input.setAttribute('aria-invalid', ok ? 'false' : 'true');
            right += ok ? 1 : 0;
        });
        element.querySelector('[data-region="score"]').textContent = str('check_result', `${right} / ${state.cells.length}`);
    };

    const onChange = async(event) => {
        const target = event.target;
        if (target.dataset.setting === 'tool') {
            state.tool = target.value;
            reset();
            await shell();
        } else if (target.dataset.setting === 'practice') {
            state.practice = target.checked;
        } else if (target.dataset.param) {
            state.params[target.dataset.param] = target.value;
        } else {
            return;
        }
        state.revealed = false;
        await output();
        notify();
    };

    element.addEventListener('change', (e) => onChange(e).catch(Notification.exception));
    element.addEventListener('click', (e) => {
        const action = e.target.closest('[data-action]');
        if (!action) {
            return;
        }
        if (action.dataset.action === 'check') {
            check();
        } else {
            state.revealed = true;
            output().catch(Notification.exception);
        }
    });
    await shell();
    await output();
    return {get: () => ({tool: state.tool, practice: state.practice,
        ...Object.fromEntries(Object.entries(state.params).map(([name, value]) => [name, String(value)]))})};
};

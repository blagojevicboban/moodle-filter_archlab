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
 * The number tools: inputs, tables of steps, and practising them.
 *
 * @module     filter_archlab/modules/numbers-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {loadStrings} from '../strings-lazy';
import {view, matches, DEFAULTS, TOOLS, ADD_OPS, BIT_OPS, BASES} from './numbers_model-lazy';
import {UNITS} from '../engine/numbers-lazy';

const KEYS = [
    'button_check', 'button_show', 'check_result', 'error_number', 'error_operand', 'error_range', 'flag_carry',
    'flag_negative', 'flag_overflow', 'flag_zero', 'head_ascii', 'head_bits', 'head_bytes', 'head_char', 'head_code',
    'head_digit', 'head_dividend', 'head_product', 'head_quotient', 'head_remainder', 'head_row', 'head_signed',
    'head_step', 'head_sum', 'head_unit', 'head_unsigned', 'head_weight', 'input_a', 'input_b', 'input_base',
    'input_from', 'input_op', 'input_practice', 'input_text', 'input_to', 'input_tool', 'input_unit', 'input_value',
    'input_width', 'label_bits', 'label_bytes', 'label_hex', 'label_result', 'op_add', 'op_sub', 'row_borrow',
    'row_carry', 'row_inverted', 'row_magnitude', 'row_plusone', 'table_add', 'table_bits', 'table_division',
    'table_places', 'table_text', 'table_twos', 'table_units', 'tool_add', 'tool_bitwise', 'tool_convert', 'tool_text',
    'tool_twos', 'tool_units', 'yourvalue',
];

let counter = 0;

/**
 * The inputs of a tool as template context.
 *
 * @param {string} tool
 * @param {Object} params
 * @param {Function} str
 * @returns {Array}
 */
const fields = (tool, params, str) => Object.keys(DEFAULTS[tool]).map((name) => {
    const value = params[name];
    let options = null;
    if (name === 'from' || name === 'base' || (name === 'to' && tool === 'convert')) {
        options = BASES.map((b) => [b, b]);
    } else if (name === 'unit' || (name === 'to' && tool === 'units')) {
        options = Object.keys(UNITS).map((u) => [u, u]);
    } else if (name === 'op') {
        options = (tool === 'add' ? ADD_OPS : BIT_OPS).map((op) => [op, tool === 'add' ? str(`op_${op}`)
            : op.toUpperCase()]);
    }
    return {
        name,
        id: `filter-archlab-${counter}-${name}`,
        label: str(`input_${name}`),
        value,
        select: !!options,
        options: (options || []).map(([id, label]) => ({id, label, selected: String(id) === String(value)})),
        width: name === 'width',
    };
});

/**
 * Build a number workspace inside an element.
 *
 * @param {HTMLElement} element
 * @param {Object} config a valid numbers scenario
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
    const id = ++counter;
    const state = {
        tool: scene.tool || 'convert',
        practice: !!(config.constraints && config.constraints.practice),
        revealed: false,
        params: {},
    };
    const reset = () => {
        state.params = {...DEFAULTS[state.tool]};
        Object.keys(state.params).forEach((name) => {
            if (state.tool === scene.tool && scene[name] !== undefined) {
                state.params[name] = scene[name];
            }
        });
    };
    reset();
    if (restored) {
        if (!scene.tool && TOOLS.includes(restored.tool)) {
            state.tool = restored.tool;
            reset();
        }
        state.practice = restored.practice === true;
        Object.keys(state.params).forEach((name) => {
            if (typeof restored[name] !== 'string') {
                return;
            }
            // A choice outside its list or a width outside its range would break the tool: keep the default.
            const list = fields(state.tool, state.params, str).find((f) => f.name === name).options;
            const number = typeof DEFAULTS[state.tool][name] === 'number';
            const value = number ? Number(restored[name]) : restored[name];
            const fits = list.length ? list.some((o) => String(o.id) === restored[name])
                : !number || (value >= 2 && value <= 32);
            if (fits) {
                state.params[name] = value;
            }
        });
    }

    const shell = async() => {
        const {html, js} = await Templates.renderForPromise('filter_archlab/numbers', {
            title,
            toolid: `filter-archlab-${id}-tool`,
            toollabel: str('input_tool'),
            // A scenario that names its tool keeps it.
            tools: scene.tool ? null : {list: TOOLS.map((t) => ({id: t, label: str(`tool_${t}`), selected: t === state.tool}))},
            fields: fields(state.tool, state.params, str),
            practiceid: `filter-archlab-${id}-practice`,
            practicelabel: str('input_practice'),
            practice: state.practice,
        });
        await Templates.replaceNodeContents(element, html, js);
    };

    const output = async() => {
        const model = view(state.tool, state.params);
        const hidden = state.practice && !state.revealed;
        const cells = [];
        const cell = (c, label) => {
            if (c.answer && hidden) {
                cells.push(c);
                return {input: true, index: cells.length - 1, label};
            }
            return {value: c.key ? str(c.key) : c.text};
        };
        const context = model.error ? {error: str(model.error, model.a)} : {
            tables: model.tables.map((t) => ({
                caption: str(t.title),
                headers: t.headers.map((h) => str(h)),
                rows: t.rows.map((row, r) => ({
                    cells: row.map((c, i) => cell(c, `${str('yourvalue')}: ${str(t.headers[i])} ${r + 1}`)),
                })),
            })),
            results: model.results.map((r) => ({label: str(r.label), cell: cell(r.cell, str(r.label))})),
        };
        if (hidden && !model.error) {
            context.buttons = {check: str('button_check'), show: str('button_show')};
        }
        const host = element.querySelector('[data-region="output"]');
        const {html, js} = await Templates.renderForPromise('filter_archlab/numbers_output', context);
        await Templates.replaceNodeContents(host, html, js);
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
            const name = target.dataset.param;
            state.params[name] = typeof DEFAULTS[state.tool][name] === 'number' ? Number(target.value) : target.value;
            if (name === 'width' && !(state.params.width >= 2 && state.params.width <= 32)) {
                state.params.width = DEFAULTS[state.tool].width;
                target.value = state.params.width;
            }
        } else {
            return;
        }
        state.revealed = false;
        await output();
        notify();
    };

    // The element stays while its contents are replaced, so the listeners are added once.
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

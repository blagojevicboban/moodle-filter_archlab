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
 * The BIOS setup utility and the search for a fault of a computer: workspaces of the module bios.
 *
 * @module     filter_archlab/modules/bios-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import {loadStrings} from '../strings-lazy';
import {DEVICES, FANS, OVERCLOCKS, KEYS, validDate, validTime, withDefaults, machineOf, start, serialize, parse, check,
    requirements, DEFAULTS} from '../engine/bios-lazy';
import {FAULTS, PARTS, TOOLS, MAX_ACTIONS, RAILS, act, cost, railOk, smartHealth, steps, serialize as saveAnswer,
    parse as parseAnswer, check as checkAnswer} from '../engine/faults-lazy';

const SETUP_KEYS = [
    'bios_utility', 'bios_goals', 'bios_after', 'bios_check', 'bios_unavailable', 'bios_saved', 'bios_discarded',
    'bios_defaults', 'bios_cleared', 'bios_baddate', 'bios_badtime', 'bios_readonly', 'tab_main', 'tab_advanced',
    'tab_boot', 'tab_security', 'tab_exit', 'exit_save', 'exit_discard', 'exit_defaults', 'exit_clear', 'button_up',
    'button_down', 'value_on', 'value_off', 'value_set', 'value_notset', 'oc_none', 'oc_plus', 'outcome_stable',
    'outcome_unstable', 'outcome_nostart', 'start_from', 'start_blocked', 'start_nodevice', 'req_bootFirst',
    'req_bootsFrom', 'req_stable', 'req_met', 'req_notmet', 'check_result',
    ...KEYS.map((key) => `set_${key}`), ...FANS.map((fan) => `fan_${fan}`), ...DEVICES.map((device) => `boot_${device}`),
];

const FAULT_KEYS = [
    'fault_symptom', 'fault_measure', 'fault_swap', 'fault_log', 'fault_diagnosis', 'fault_choose', 'fault_check',
    'fault_reset', 'fault_steps', 'fault_limit', 'fault_right', 'fault_wrong', 'fault_within', 'fault_over',
    'rail_ok', 'rail_bad', 'rail_v33', 'rail_v5', 'rail_v12', 'smart_unknown', 'smart_realloc', 'smart_pending',
    'smart_hours', 'smart_good', 'smart_bad', 'temps_cpu', 'temps_fan', 'log_swap_fixed', 'log_swap_same',
    'post_none', 'check_result', 'decsep',
    ...TOOLS.map((tool) => `tool_${tool}`), ...PARTS.map((part) => `fpart_${part}`),
    'beep_none', 'beep_short1', 'beep_short2', 'beep_short3', 'beep_long3', 'beep_long1short2',
    'post_00', 'post_C1', 'post_D4', 'post_A2', 'post_F3',
    ...[...new Set(Object.values(FAULTS).map((fault) => fault.symptom))].map((symptom) => `symptom_${symptom}`),
];

const TABS = {
    main: ['date', 'time'],
    advanced: ['virtualization', 'xmp', 'overclock', 'fan'],
    boot: ['boot'],
    security: ['password', 'secureBoot'],
    exit: [],
};

let counter = 0;

const element_ = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
};

const button_ = (className, text, data) => {
    const node = element_('button', className, text);
    node.type = 'button';
    Object.assign(node.dataset, data);
    return node;
};

/**
 * Write the lines of a result into a host.
 *
 * @param {HTMLElement} host
 * @param {string[]} lines
 */
const report = (host, lines) => {
    host.textContent = '';
    const list = element_('ul', 'filter-archlab-result', '');
    lines.forEach((line) => list.appendChild(element_('li', '', line)));
    host.appendChild(list);
};

/**
 * The setup utility.
 *
 * @param {HTMLElement} element
 * @param {Object} config
 * @param {string} title
 * @param {Object} options input, readonly, state and onChange
 * @returns {Promise<{get: function(): Object}>}
 */
const setup = async(element, config, title, options) => {
    const {input = null, readonly = false, state: restored = null, onChange: notify = () => null} = options;
    const {scene, spec = {}} = config;
    const str = await loadStrings(SETUP_KEYS);
    const machine = machineOf(scene.machine);
    const start0 = withDefaults(scene.settings) || withDefaults({});
    let saved = parse(input ? input.value : restored?.answer) || start0;
    let draft = JSON.parse(JSON.stringify(saved));
    let tab = 'main';

    const valueText = (key, value) => {
        if (key === 'overclock') {
            return value === 0 ? str('oc_none') : str('oc_plus', value);
        }
        if (key === 'fan') {
            return str(`fan_${value}`);
        }
        if (key === 'password') {
            return value ? str('value_set') : str('value_notset');
        }
        return typeof value === 'boolean' ? str(value ? 'value_on' : 'value_off') : String(value);
    };
    const requirementText = (requirement) => {
        if (requirement.startsWith('set:')) {
            const key = requirement.slice(4);
            return `${str(`set_${key}`)}: ${valueText(key, spec.set[key])}`;
        }
        if (requirement === 'stable') {
            return str('req_stable');
        }
        return str(`req_${requirement}`, str(`boot_${spec[requirement]}`));
    };
    const goals = requirements(spec).map((requirement) => ({text: requirementText(requirement)}));

    const id = ++counter;
    const {html, js} = await Templates.renderForPromise('filter_archlab/setup', {
        title, goals, checkable: !input && goals.length > 0,
        labels: {goals: str('bios_goals'), utility: str('bios_utility'), after: str('bios_after'), check: str('bios_check')},
    });
    await Templates.replaceNodeContents(element, html, js);
    const region = (name) => element.querySelector(`[data-region="${name}"]`);
    const say = (text) => {
        region('status').textContent = text;
    };

    const outcome = () => {
        const result = start(saved, machine);
        const lines = [];
        if (result.state === 'nostart') {
            lines.push(str('outcome_nostart'));
        } else {
            lines.push(str(result.state === 'stable' ? 'outcome_stable' : 'outcome_unstable'));
            if (result.device) {
                lines.push(str('start_from', str(`boot_${result.device}`)));
            } else {
                lines.push(str(result.reason === 'blocked' ? 'start_blocked' : 'start_nodevice',
                    result.blocked.map((device) => str(`boot_${device}`)).join(', ')));
            }
        }
        region('outcome').textContent = lines.join(' ');
    };

    const store = () => {
        if (input) {
            input.value = serialize(saved);
            input.dispatchEvent(new Event('change', {bubbles: true}));
        }
        outcome();
        notify();
    };

    const row = (key, control, note) => {
        const wrap = element_('div', 'filter-archlab-biosrow', '');
        const label = element_('label', 'filter-archlab-bioslabel', str(`set_${key}`));
        control.id = `filter-archlab-set-${id}-${key}`;
        label.htmlFor = control.id;
        wrap.appendChild(label);
        wrap.appendChild(control);
        if (note) {
            wrap.appendChild(element_('span', 'filter-archlab-module', note));
        }
        return wrap;
    };
    const locked = (key) => (key === 'virtualization' && !machine.virt) || (key === 'xmp' && !machine.xmp)
        || (key === 'overclock' && !machine.overclock);

    const control = (key) => {
        let node;
        if (key === 'date' || key === 'time') {
            node = document.createElement('input');
            node.type = 'text';
            node.className = 'form-control w-auto';
            node.value = draft[key];
            node.size = 12;
            node.autocomplete = 'off';
            node.addEventListener('input', () => {
                draft[key] = node.value;
            });
        } else if (key === 'overclock' || key === 'fan') {
            node = document.createElement('select');
            node.className = 'custom-select form-select w-auto';
            (key === 'fan' ? FANS : OVERCLOCKS).forEach((value) => {
                const option = document.createElement('option');
                option.value = String(value);
                option.textContent = valueText(key, value);
                option.selected = draft[key] === value;
                node.appendChild(option);
            });
            node.addEventListener('change', () => {
                draft[key] = key === 'fan' ? node.value : Number(node.value);
            });
        } else {
            node = document.createElement('input');
            node.type = 'checkbox';
            node.checked = draft[key];
            node.addEventListener('change', () => {
                draft[key] = node.checked;
            });
        }
        node.disabled = readonly || locked(key);
        return row(key, node, locked(key) ? str('bios_unavailable') : '');
    };

    const bootList = (body) => {
        const list = element_('ol', 'filter-archlab-bootorder', '');
        draft.boot.forEach((device, index) => {
            const item = element_('li', '', str(`boot_${device}`));
            if (!readonly) {
                const up = button_('btn btn-sm btn-secondary', str('button_up'), {move: index, by: -1});
                const down = button_('btn btn-sm btn-secondary', str('button_down'), {move: index, by: 1});
                up.disabled = index === 0;
                down.disabled = index === draft.boot.length - 1;
                item.appendChild(up);
                item.appendChild(down);
            }
            list.appendChild(item);
        });
        body.appendChild(element_('div', 'filter-archlab-heading', str('set_boot')));
        body.appendChild(list);
    };

    const render = () => {
        const tabs = region('tabs');
        tabs.textContent = '';
        Object.keys(TABS).forEach((name) => {
            const node = button_(`btn btn-sm ${name === tab ? 'btn-primary' : 'btn-secondary'}`, str(`tab_${name}`), {tab: name});
            node.setAttribute('role', 'tab');
            node.setAttribute('aria-selected', String(name === tab));
            tabs.appendChild(node);
        });
        const body = region('body');
        body.textContent = '';
        if (tab === 'exit') {
            [['save', 'exit_save'], ['discard', 'exit_discard'], ['defaults', 'exit_defaults'], ['clear', 'exit_clear']]
                .forEach(([action, key]) => {
                    const node = button_('btn btn-secondary', str(key), {action});
                    node.disabled = readonly;
                    body.appendChild(node);
                });
        } else if (tab === 'boot') {
            bootList(body);
        } else {
            TABS[tab].forEach((key) => body.appendChild(control(key)));
        }
    };

    const save = () => {
        if (!validDate(draft.date)) {
            say(str('bios_baddate'));
            tab = 'main';
            return false;
        }
        if (!validTime(draft.time)) {
            say(str('bios_badtime'));
            tab = 'main';
            return false;
        }
        saved = JSON.parse(JSON.stringify(draft));
        store();
        say(str('bios_saved'));
        return true;
    };

    element.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) {
            return;
        }
        const {tab: name, move, by, action} = button.dataset;
        let focus = null;
        if (name) {
            tab = name;
            focus = `[data-tab="${name}"]`;
        } else if (move !== undefined) {
            const from = Number(move);
            const to = from + Number(by);
            [draft.boot[from], draft.boot[to]] = [draft.boot[to], draft.boot[from]];
            focus = `[data-move="${to}"][data-by="${by}"]`;
        } else if (action === 'save') {
            save();
        } else if (action === 'discard') {
            draft = JSON.parse(JSON.stringify(saved));
            say(str('bios_discarded'));
        } else if (action === 'defaults') {
            draft = JSON.parse(JSON.stringify(DEFAULTS));
            say(str('bios_defaults'));
        } else if (action === 'clear') {
            saved = JSON.parse(JSON.stringify(DEFAULTS));
            draft = JSON.parse(JSON.stringify(saved));
            store();
            say(str('bios_cleared'));
        } else if (action === 'check') {
            const result = check(config, saved);
            const lines = [str('check_result', `${result.right} / ${result.total}`)];
            requirements(spec).forEach((requirement) => {
                lines.push(str(result.results[requirement] ? 'req_met' : 'req_notmet', requirementText(requirement)));
            });
            report(region('result'), lines);
            return;
        } else {
            return;
        }
        render();
        if (focus) {
            const again = element.querySelector(focus) || element.querySelector('[role="tab"][aria-selected="true"]');
            if (again && !again.disabled) {
                again.focus();
            }
        }
    });

    render();
    outcome();
    if (readonly) {
        say(str('bios_readonly'));
    }
    return {get: () => ({answer: serialize(saved)})};
};

/**
 * One millivolt reading as volts with two decimals, without floating point.
 *
 * @param {number} millivolts
 * @param {string} separator
 * @returns {string}
 */
const volts = (millivolts, separator) => {
    const hundredths = Math.round(millivolts / 10);
    return `${Math.floor(hundredths / 100)}${separator}${String(hundredths % 100).padStart(2, '0')}`;
};

/**
 * The search for a fault.
 *
 * @param {HTMLElement} element
 * @param {Object} config
 * @param {string} title
 * @param {Object} options input, readonly, state and onChange
 * @returns {Promise<{get: function(): Object}>}
 */
const diagnose = async(element, config, title, options) => {
    const {input = null, readonly = false, state: restored = null, onChange: notify = () => null} = options;
    const {scene, spec = {}} = config;
    const str = await loadStrings(FAULT_KEYS);
    const limit = Object.prototype.hasOwnProperty.call(spec, 'maxSteps') ? spec.maxSteps : null;
    const before = parseAnswer(input ? input.value : restored?.answer);
    let actions = before ? before.actions : [];
    let diagnosis = before ? before.diagnosis : '';

    const id = ++counter;
    const {html, js} = await Templates.renderForPromise('filter_archlab/fault', {
        title, id: `filter-archlab-fault-${id}`, editable: !readonly, checkable: !input,
        symptom: str(`symptom_${FAULTS[scene.fault].symptom}`),
        labels: {
            symptom: str('fault_symptom'), measure: str('fault_measure'), swap: str('fault_swap'), log: str('fault_log'),
            diagnosis: str('fault_diagnosis'), check: str('fault_check'), reset: str('fault_reset'),
        },
    });
    await Templates.replaceNodeContents(element, html, js);
    const region = (name) => element.querySelector(`[data-region="${name}"]`);
    const sep = str('decsep');

    const describe = (action) => {
        const shown = act(scene.fault, action);
        if (action.startsWith('swap:')) {
            return str(shown.fixed ? 'log_swap_fixed' : 'log_swap_same', str(`fpart_${action.slice(5)}`));
        }
        if (action === 'beep') {
            const post = shown.post === null ? str('post_none') : str(`post_${shown.post}`);
            return `${str(`beep_${shown.beep}`)}. ${post}`;
        }
        if (action === 'rails') {
            return Object.keys(RAILS).map((rail) => `${str(`rail_${rail}`)} = ${volts(shown[rail], sep)} V `
                + `(${str(railOk(rail, shown[rail]) ? 'rail_ok' : 'rail_bad')})`).join('; ');
        }
        if (action === 'smart') {
            if (!shown.available) {
                return str('smart_unknown');
            }
            return `${str('smart_realloc')}: ${shown.realloc}; ${str('smart_pending')}: ${shown.pending}; `
                + `${str('smart_hours')}: ${shown.hours}. ${str(smartHealth(shown) === 'bad' ? 'smart_bad' : 'smart_good')}`;
        }
        return `${str('temps_cpu')}: ${shown.cpu} °C; ${str('temps_fan')}: ${shown.fan} rpm`;
    };

    const store = () => {
        if (input) {
            input.value = saveAnswer(actions, diagnosis);
            input.dispatchEvent(new Event('change', {bubbles: true}));
        }
        notify();
    };

    const render = () => {
        const log = region('log');
        log.textContent = '';
        actions.forEach((action) => {
            const name = action.startsWith('swap:') ? str('fault_swap') : str(`tool_${action}`);
            const item = element_('li', '', '');
            item.appendChild(element_('strong', '', `${name}: `));
            item.appendChild(document.createTextNode(describe(action)));
            log.appendChild(item);
        });
        const allowed = limit === null ? '' : ` ${str('fault_limit', limit)}`;
        region('steps').textContent = `${str('fault_steps', steps(actions))}${allowed}`;
        const select = region('diagnosis');
        select.textContent = '';
        ['', ...PARTS].forEach((part) => {
            const option = document.createElement('option');
            option.value = part;
            option.textContent = part === '' ? str('fault_choose') : str(`fpart_${part}`);
            option.selected = diagnosis === part;
            select.appendChild(option);
        });
        select.disabled = readonly;
        if (!readonly) {
            const full = actions.length >= MAX_ACTIONS;
            const tools = region('tools');
            tools.textContent = '';
            TOOLS.forEach((tool) => {
                const node = button_('btn btn-secondary', str(`tool_${tool}`), {action: tool});
                node.disabled = full;
                tools.appendChild(node);
            });
            const swaps = region('swaps');
            swaps.textContent = '';
            PARTS.forEach((part) => {
                const node = button_('btn btn-secondary', `${str(`fpart_${part}`)} (${cost(`swap:${part}`)})`,
                    {action: `swap:${part}`});
                node.disabled = full;
                swaps.appendChild(node);
            });
        }
    };

    element.addEventListener('change', (e) => {
        if (e.target === region('diagnosis')) {
            diagnosis = e.target.value;
            store();
        }
    });
    element.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) {
            return;
        }
        const {action} = button.dataset;
        if (action === 'check') {
            const result = checkAnswer(config, {actions, diagnosis});
            const lines = [str('check_result', `${result.right} / ${result.total}`)];
            const found = diagnosis === FAULTS[scene.fault].part;
            lines.push(str(found ? 'fault_right' : 'fault_wrong'));
            if (limit !== null && found) {
                lines.push(str(result.steps <= limit ? 'fault_within' : 'fault_over', result.steps));
            }
            report(region('result'), lines);
            return;
        }
        if (action === 'reset') {
            actions = [];
            diagnosis = '';
            region('result').textContent = '';
        } else if (action && actions.length < MAX_ACTIONS) {
            actions.push(action);
        } else {
            return;
        }
        store();
        render();
        const again = action === 'reset' ? null : element.querySelector(`[data-action="${action}"]`);
        if (again && !again.disabled) {
            again.focus();
        }
    });

    render();
    return {get: () => ({answer: saveAnswer(actions, diagnosis)})};
};

/**
 * Build the workspace of the module bios inside an element.
 *
 * @param {HTMLElement} element
 * @param {Object} config a valid scenario of the module bios
 * @param {string} title
 * @param {Object} [options]
 * @param {HTMLInputElement} [options.input] holds the answer as text; read at the start and written after every change
 * @param {boolean} [options.readonly]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>}
 */
export const mount = (element, config, title, options = {}) => (config.scene.tool === 'diagnose' ? diagnose : setup)(
    element, config, title, options);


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
 * The workspace of the module install: a computer, its disks, firmware and systems, and the actions on them. What is
 * done is kept as a list of commands; the state is always that list carried out from the start.
 *
 * @module     filter_archlab/modules/install-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import {loadStrings} from '../strings-lazy';
import {CHECKS, MAX_COMMANDS, apply, check, gaps, parse, prepare, run, running, serialize} from '../engine/install-lazy';
import {ACTIONS, ALL_ACTIONS, ARG_NAMES, PREFIXES, TABS, TRANSLATED, actionOf, choices, describeCheck,
    word} from './install_view-lazy';

/** Why a command can be refused. */
const REASONS = [
    'bootorder', 'cpu', 'dhcp', 'exists', 'filesystem', 'firstadmin', 'inuse', 'label', 'lastadmin', 'latest', 'missing',
    'needos', 'needsetup', 'needuefi', 'nobattery', 'noboot', 'nodevice', 'nodisk', 'nodriver', 'noesp', 'nogroup',
    'noimage', 'nopart', 'nopower', 'nospace', 'notable', 'notempty', 'notrunning', 'noupgrade', 'nouser', 'partlimit',
    'ram', 'samedisk', 'secureboot', 'simple', 'small', 'syntax', 'tablemode', 'toofull', 'toomany', 'tooshort', 'tpm',
];

const KEYS = [
    'inst_actions', 'inst_goals', 'inst_check', 'inst_history', 'inst_undo', 'inst_reset', 'inst_do', 'inst_action',
    'inst_done', 'inst_readonly', 'inst_computer', 'inst_disks', 'inst_boot', 'inst_system', 'inst_free', 'inst_none',
    'inst_off', 'inst_insetup', 'inst_running', 'inst_memory', 'inst_firmware', 'inst_notable', 'inst_level',
    'inst_images', 'inst_backups', 'inst_accounts', 'inst_groups', 'inst_policies', 'inst_devices', 'inst_settings',
    'inst_mounts', 'inst_nopassword', 'inst_disabled', 'req_met', 'req_notmet', 'check_result', 'set_secureBoot',
    'head_label', 'head_fs', 'head_size', 'head_used', 'head_os',
    ...ARG_NAMES.map((name) => `arg_${name}`),
    ...ALL_ACTIONS.map((a) => `act_${a.id}`),
    ...TABS.map((tab) => `insttab_${tab}`),
    ...REASONS.map((code) => `err_${code}`),
    ...Object.keys(CHECKS).map((type) => `chk_${type}`),
    ...Object.entries(TRANSLATED).flatMap(([kind, values]) => values.map((value) => PREFIXES[kind] + value)),
    ...['ok', 'missing', 'basic', 'disabled'].map((state) => `devstate_${state}`),
];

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

const list_ = (host, lines) => {
    const list = element_('ul', 'filter-archlab-result', '');
    lines.forEach((line) => list.appendChild(element_('li', '', line)));
    host.appendChild(list);
};

const table_ = (caption, headers, rows) => {
    const wrap = element_('div', 'table-responsive', '');
    const table = element_('table', 'table table-sm table-bordered w-auto', '');
    table.appendChild(element_('caption', '', caption));
    const head = table.createTHead().insertRow();
    headers.forEach((text) => {
        const th = element_('th', '', text);
        th.scope = 'col';
        head.appendChild(th);
    });
    const body = table.createTBody();
    rows.forEach((row) => {
        const tr = body.insertRow();
        row.forEach((text) => {
            tr.insertCell().textContent = text;
        });
    });
    wrap.appendChild(table);
    return wrap;
};

/**
 * Build the workspace inside an element.
 *
 * @param {HTMLElement} element
 * @param {Object} config a valid scenario of the module install
 * @param {string} title
 * @param {Object} [options]
 * @param {HTMLInputElement} [options.input] holds the answer as text; read at the start and written after every change
 * @param {boolean} [options.readonly]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>} the state as a flat object of strings and booleans
 */
export const mount = async(element, config, title, options = {}) => {
    const {input = null, readonly = false, state: restored = null, onChange: notify = () => null} = options;
    const str = await loadStrings(KEYS);
    const checks = config.spec?.checks || [];

    // Only the commands that were done are kept.
    let history = [];
    let state = prepare(config.scene);
    parse(input ? input.value : restored?.answer || '').forEach((line) => {
        if (apply(state, line) === null) {
            history.push(line);
        }
    });

    let tab = TABS[0];
    let actionId = ACTIONS[tab][0].id;
    let values = [];

    const id = ++counter;
    const {html, js} = await Templates.renderForPromise('filter_archlab/install', {
        title, goals: checks.map((line) => ({text: describeCheck(str, line)})), editable: !readonly,
        checkable: !input && checks.length > 0,
        labels: {goals: str('inst_goals'), actions: str('inst_actions'), history: str('inst_history'),
            undo: str('inst_undo'), reset: str('inst_reset'), check: str('inst_check')},
    });
    await Templates.replaceNodeContents(element, html, js);
    const region = (name) => element.querySelector(`[data-region="${name}"]`);
    const say = (text) => {
        const status = region('status');
        if (status) {
            status.textContent = text;
        }
    };
    const onoff = (value) => str(`value_${value}`);

    const machine = () => {
        const host = region('machine');
        host.textContent = '';
        const env = state.env.type === 'off' ? str('inst_off')
            : str(state.env.type === 'setup' ? 'inst_insetup' : 'inst_running',
                state.env.type === 'setup' ? str(`os_${state.env.value}`) : `${str(`os_${running(state).os}`)} (${
                    state.env.value})`);
        list_(host, [
            `${str('inst_computer')}: ${state.bits} bit, ${str('inst_memory')} ${state.ram} MB, TPM: ${
                onoff(state.tpm ? 'on' : 'off')}, ${str(`power_${state.power}`)}`,
            `${str('inst_firmware')} ${state.firmware.version}: ${state.firmware.mode.toUpperCase()}, ${
                str('set_secureBoot')}: ${onoff(state.firmware.secureboot)}, ${str(`first_${state.firmware.bootfirst}`)}`,
            `${str('inst_boot')}: ${state.boot.entries.length ? `${str(`manager_${state.boot.manager}`)}: ${
                state.boot.entries.map((label) => (label === state.boot.default ? `[${label}]` : label)).join(', ')}`
                : str('inst_none')}`,
            env,
        ]);
    };

    const disks = () => {
        const host = region('disks');
        host.textContent = '';
        host.appendChild(element_('div', 'filter-archlab-heading', str('inst_disks')));
        state.disks.forEach((d) => {
            const caption = `${d.id}: ${d.size} GB, ${d.table ? d.table.toUpperCase() : str('inst_notable')}`;
            const bar = element_('div', 'filter-archlab-diskbar', '');
            bar.setAttribute('aria-hidden', 'true');
            const pieces = [...d.parts.map((p) => ({start: p.start, size: p.size, part: p})),
                ...(d.table ? gaps(d).map((g) => ({...g, part: null})) : [])].sort((a, b) => a.start - b.start);
            pieces.forEach((piece) => {
                const block = element_('div', piece.part ? 'filter-archlab-part' : 'filter-archlab-part filter-archlab-free',
                    piece.part ? piece.part.label : str('inst_free'));
                block.style.flexGrow = String(Math.max(1, Math.round(piece.size * 100 / d.size)));
                bar.appendChild(block);
            });
            host.appendChild(bar);
            const rows = pieces.map((piece) => {
                const p = piece.part;
                return p ? [p.label, p.fs, String(p.size), String(p.used), p.system ? str(`os_${p.system.os}`) : '']
                    : [str('inst_free'), '', String(piece.size), '', ''];
            });
            host.appendChild(table_(caption,
                [str('head_label'), str('head_fs'), str('head_size'), str('head_used'), str('head_os')], rows));
        });
        const extra = [];
        if (state.images.length) {
            extra.push(`${str('inst_images')}: ${state.images.map((i) => `${i.name} (${i.disk} → ${i.on})`).join(', ')}`);
        }
        if (state.backups.length) {
            extra.push(`${str('inst_backups')}: ${state.backups.map((b) => `${b.from} → ${b.to}`).join(', ')}`);
        }
        if (extra.length) {
            list_(host, extra);
        }
    };

    const system = () => {
        const host = region('system');
        host.textContent = '';
        const os = running(state);
        if (!os) {
            return;
        }
        host.appendChild(element_('div', 'filter-archlab-heading',
            `${str('inst_system')}: ${str(`os_${os.os}`)}, ${str('inst_level')} ${os.level}`));
        const shown = (key, value) => {
            if (value === '') {
                return '-';
            }
            const kinds = {language: 'language', timezone: 'timezone', netprofile: 'netprofile'};
            return value === 'on' || value === 'off' ? onoff(value) : word(str, kinds[key] || null, value);
        };
        const accounts = os.accounts.map((a) => {
            const marks = [str(`accounttype_${a.type}`), ...(a.password ? [] : [str('inst_nopassword')]),
                ...(a.enabled ? [] : [str('inst_disabled')]), ...a.groups];
            return `${a.name} (${marks.join(', ')})`;
        });
        const none = str('inst_none');
        list_(host, [
            `${str('inst_settings')}: ${Object.entries(os.settings)
                .map(([key, value]) => `${str(`setting_${key}`)} = ${shown(key, value)}`).join('; ')}`,
            `${str('inst_accounts')}: ${accounts.join('; ') || none}`,
            `${str('inst_groups')}: ${os.groups.join(', ') || none}`,
            `${str('inst_policies')}: ${Object.entries(os.policies)
                .map(([key, value]) => `${str(`policy_${key}`)} = ${key === 'complexity' ? onoff(value ? 'on' : 'off') : value}`)
                .join('; ')}`,
            `${str('inst_devices')}: ${os.devices.map((d) => `${str(`dev_${d.id}`)}: ${str(`devstate_${d.state}`)}${
                d.version ? ` (v${d.version})` : ''}`).join('; ')}`,
            `${str('inst_mounts')}: ${os.mounts.map((m) => `${m.point} = ${m.label}`).join(', ') || none}`,
        ]);
    };

    const action = () => ACTIONS[tab].find((a) => a.id === actionId) || ACTIONS[tab][0];

    const field = (name, label, control) => {
        const wrap = element_('div', 'filter-archlab-input', '');
        const title_ = element_('label', '', label);
        control.id = `filter-archlab-inst-${id}-${name}`;
        title_.htmlFor = control.id;
        wrap.appendChild(title_);
        wrap.appendChild(control);
        return wrap;
    };

    const select = (list, selected) => {
        const node = document.createElement('select');
        node.className = 'custom-select form-select w-auto';
        list.forEach(([value, label]) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            option.selected = value === selected;
            node.appendChild(option);
        });
        return node;
    };

    const form = () => {
        if (readonly) {
            return;
        }
        const tabs = region('tabs');
        tabs.textContent = '';
        TABS.forEach((name) => {
            const node = button_(`btn btn-sm ${name === tab ? 'btn-primary' : 'btn-secondary'}`, str(`insttab_${name}`),
                {tab: name});
            node.setAttribute('role', 'tab');
            node.setAttribute('aria-selected', String(name === tab));
            tabs.appendChild(node);
        });
        const body = region('form');
        body.textContent = '';
        const current = action();
        const pick = select(ACTIONS[tab].map((a) => [a.id, str(`act_${a.id}`)]), current.id);
        pick.dataset.role = 'action';
        body.appendChild(field('action', str('inst_action'), pick));
        current.args.forEach((arg, index) => {
            const list = choices(arg.kind, state, values);
            let control;
            if (list) {
                if (!list.values.includes(values[index])) {
                    values[index] = list.values[0] || '';
                }
                control = select(list.values.map((v) => [v, word(str, list.kind, v)]), values[index]);
            } else {
                control = document.createElement('input');
                control.type = 'text';
                control.className = 'form-control w-auto';
                control.size = 14;
                control.maxLength = 32;
                control.autocomplete = 'off';
                control.spellcheck = false;
                values[index] = values[index] || '';
                control.value = values[index];
            }
            control.dataset.arg = String(index);
            body.appendChild(field(`arg${index}`, str(`arg_${arg.name}`), control));
        });
        body.appendChild(button_('btn btn-primary filter-archlab-do', str('inst_do'), {action: 'do'}));
    };

    const log = () => {
        const host = region('history');
        host.textContent = '';
        history.forEach((line) => {
            const done = actionOf(line);
            let text = line;
            if (done) {
                const shown = done.values.map((value, i) => {
                    const list = choices(done.action.args[i].kind, state, done.values.slice(0, i));
                    return word(str, list ? list.kind : null, value);
                });
                text = `${str(`act_${done.action.id}`)}${shown.length ? `: ${shown.join(', ')}` : ''}`;
            }
            host.appendChild(element_('li', '', text));
        });
    };

    const render = () => {
        machine();
        disks();
        system();
        form();
        log();
    };

    const store = () => {
        if (input) {
            input.value = serialize(history);
            input.dispatchEvent(new Event('change', {bubbles: true}));
        }
        notify();
    };

    const replay = () => {
        state = run(prepare(config.scene), history);
        store();
    };

    const perform = () => {
        const current = action();
        const given = values.slice(0, current.args.length).map((v) => v.trim());
        if (given.length < current.args.length || given.some((v) => v === '' || /[\s;]/.test(v))) {
            say(str('err_missing'));
            return;
        }
        if (history.length >= MAX_COMMANDS) {
            say(str('err_toomany'));
            return;
        }
        const line = [current.words, ...given].join(' ');
        const refused = apply(state, line);
        if (refused) {
            say(str(`err_${refused}`));
            return;
        }
        history.push(line);
        store();
        say(str('inst_done', str(`act_${current.id}`)));
        region('result')?.replaceChildren();
        render();
        element.querySelector('[data-action="do"]')?.focus();
    };

    element.addEventListener('input', (e) => {
        if (e.target.dataset.arg !== undefined) {
            values[Number(e.target.dataset.arg)] = e.target.value;
        }
    });
    element.addEventListener('change', (e) => {
        if (e.target.dataset.role === 'action') {
            actionId = e.target.value;
            values = [];
            form();
            element.querySelector('[data-role="action"]').focus();
        } else if (e.target.dataset.arg !== undefined && e.target.tagName === 'SELECT') {
            const index = Number(e.target.dataset.arg);
            values[index] = e.target.value;
            // The choices of the arguments after this one can depend on it.
            if (action().args[index + 1]?.kind === 'value') {
                values.length = index + 1;
                form();
                element.querySelector(`[data-arg="${index}"]`).focus();
            }
        }
    });
    element.addEventListener('keydown', (e) => {
        // Enter must not submit the quiz around the workspace.
        if (e.key === 'Enter' && e.target.matches('input[data-arg]')) {
            e.preventDefault();
            perform();
        }
    });
    element.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) {
            return;
        }
        const {tab: name, action: what} = button.dataset;
        if (name) {
            tab = name;
            actionId = ACTIONS[name][0].id;
            values = [];
            form();
            element.querySelector(`[data-tab="${name}"]`).focus();
        } else if (what === 'do') {
            perform();
        } else if (what === 'undo' || what === 'reset') {
            history = what === 'undo' ? history.slice(0, -1) : [];
            replay();
            say('');
            region('result')?.replaceChildren();
            render();
        } else if (what === 'check') {
            const result = check(config, history);
            const host = region('result');
            host.textContent = '';
            list_(host, [str('check_result', `${result.right} / ${result.total}`),
                ...checks.map((line, i) => str(result.results[i] ? 'req_met' : 'req_notmet', describeCheck(str, line)))]);
        }
    });

    render();
    if (readonly) {
        say(str('inst_readonly'));
    }
    return {get: () => ({answer: serialize(history)})};
};

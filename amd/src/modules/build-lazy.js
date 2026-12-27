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
 * The assembly workspace: choose a part, then the place for it; and the cabling of the devices to the back panel.
 *
 * @module     filter_archlab/modules/build-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import {loadStrings} from '../strings-lazy';
import {formatMinor} from '../describe-lazy';
import {CASES, PARTS, SUPPLIES, STAGES, TURNS, REAR_PANEL, socketKind} from '../engine/parts-lazy';
import {refusal, remove, replay, check, checkPorts, parse, serialize} from '../engine/build-lazy';
import {draw} from '../ui/case_scene-lazy';

const KEYS = [
    'build_check', 'build_empty', 'build_esd', 'build_free', 'build_guided', 'build_installed', 'build_ok', 'build_pick',
    'build_placed', 'build_price', 'build_removed', 'build_remove', 'build_reset', 'build_scene', 'build_slot_empty',
    'build_tray', 'build_turn', 'build_watts', 'check_result', 'label_budget', 'label_musthave', 'label_ports',
    'label_purpose', 'ports_devices', 'ports_free', 'ports_ok', 'ports_panel', 'ports_pick', 'ports_wrong',
    'has_optical', 'has_wifi', 'port_audio', 'port_dp', 'port_hdmi', 'port_rj45', 'port_usb_a', 'port_usb_c', 'port_vga',
    'port_audio_in', 'port_audio_out', 'purpose_gaming', 'purpose_office', 'purpose_storage', 'decsep',
];

const REASONS = ['toomany', 'stock', 'place', 'taken', 'noboard', 'nocpu', 'covered', 'form', 'socket', 'coolersocket',
    'coolerheight', 'ramtype', 'noslot', 'gpulength', 'notch', 'noconnector', 'nopsuplug', 'nopsu', 'nodrive',
    'nostandoffs', 'order'];

const NEEDS = ['standoffs', 'board', 'cpu', 'paste', 'cooler', 'ram', 'storage', 'psu', 'atx24', 'cpu8', 'front'];

const FAULTS = ['cooling', 'power', 'novideo', 'gpupower', 'drivecables', 'channels', 'ramsize', 'needgpu', 'needssd',
    'needhdd', 'musthave', 'ports', 'budget', 'order'];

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
 * The cabling exercise.
 *
 * @param {HTMLElement} element
 * @param {Object} scene
 * @param {string} title
 * @param {Object} [options]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>} the state as a flat object of strings and booleans
 */
const cabling = async(element, scene, title, options) => {
    const {readonly = false, state: restored = null, onChange: notify = () => null} = options;
    const str = await loadStrings([...KEYS, ...scene.devices.map((d) => `device_${d}`)]);
    const {html, js} = await Templates.renderForPromise('filter_archlab/ports', {
        title,
        labels: {
            pick: str('ports_pick'), devices: str('ports_devices'), panel: str('ports_panel'), check: str('build_check'),
            reset: str('build_reset'),
        },
    });
    await Templates.replaceNodeContents(element, html, js);
    const region = (name) => element.querySelector(`[data-region="${name}"]`);
    let plugged = Object.fromEntries(String(restored?.answer || '').split(',').map((item) => item.split('='))
        .filter(([device, socket]) => scene.devices.includes(device) && REAR_PANEL.includes(socket)));
    let chosen = null;

    const name = (socket) => {
        const type = socketKind(socket);
        const label = str(`port_${type}`);
        return type === socket ? label : `${label} ${socket.slice(-1)}`;
    };
    const show = () => {
        region('devices').textContent = '';
        scene.devices.forEach((device) => {
            const socket = plugged[device];
            const text = socket ? `${str(`device_${device}`)} → ${name(socket)}` : str(`device_${device}`);
            const node = button_(`btn btn-sm ${device === chosen ? 'btn-primary' : 'btn-secondary'}`, text, {device});
            node.setAttribute('aria-pressed', String(device === chosen));
            region('devices').appendChild(node);
        });
        region('panel').textContent = '';
        REAR_PANEL.forEach((socket) => {
            const device = Object.keys(plugged).find((d) => plugged[d] === socket);
            const node = button_(`filter-archlab-socket filter-archlab-${socketKind(socket)}`, '', {socket});
            node.appendChild(element_('span', 'filter-archlab-socketname', name(socket)));
            node.appendChild(element_('span', 'filter-archlab-socketuse',
                device ? str(`device_${device}`) : str('ports_free')));
            region('panel').appendChild(node);
        });
    };

    element.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button || readonly) {
            return;
        }
        const {device, socket, action} = button.dataset;
        let focus = null;
        if (device) {
            chosen = device;
            focus = `[data-device="${device}"]`;
        } else if (socket) {
            focus = `[data-socket="${socket}"]`;
            const there = Object.keys(plugged).find((d) => plugged[d] === socket);
            delete plugged[there];
            if (chosen) {
                plugged[chosen] = socket;
                chosen = null;
            }
            notify();
        } else if (action === 'check') {
            const result = checkPorts(scene.devices, plugged);
            const wrong = result.wrong.map((d) => str(`device_${d}`)).join(', ');
            report(region('result'), [str('check_result', `${result.right} / ${result.total}`),
                result.wrong.length ? str('ports_wrong', wrong) : str('ports_ok')]);
            return;
        } else if (action === 'reset') {
            plugged = {};
            chosen = null;
            region('result').textContent = '';
            notify();
        } else {
            return;
        }
        show();
        if (focus) {
            element.querySelector(focus).focus();
        }
    });
    show();
    if (readonly) {
        element.querySelectorAll('button').forEach((button) => {
            button.disabled = true;
        });
    }
    return {get: () => ({answer: Object.entries(plugged).map((pair) => pair.join('=')).sort().join(',')})};
};

/**
 * Build the assembly workspace inside an element.
 *
 * @param {HTMLElement} element
 * @param {Object} config a valid build scenario
 * @param {string} title
 * @param {Object} [options]
 * @param {HTMLInputElement} [options.input] holds the build as text; read at the start and written after every change
 * @param {boolean} [options.readonly]
 * @param {Object} [options.state] a state that get() gave before, to open the workspace with
 * @param {Function} [options.onChange] called after the reader changes something
 * @returns {Promise<{get: function(): Object}>} the state as a flat object of strings and booleans
 */
export const mount = async(element, config, title, options = {}) => {
    const {scene, spec = {}, constraints = {}} = config;
    if (scene.tool === 'ports') {
        return cabling(element, scene, title, options);
    }
    const {input = null, readonly = false, state: restored = null, onChange: notify = () => null} = options;
    // An exercise may start with parts already in (to find what is wrong).
    const given = (scene.setup || []).join(',');
    const stock = [...new Set(scene.stock)].filter((id) => Object.prototype.hasOwnProperty.call(PARTS, id));
    const box = Object.prototype.hasOwnProperty.call(CASES, scene.case) ? scene.case : 'atx_mid';
    const str = await loadStrings([
        ...KEYS, `case_${box}`,
        ...stock.map((id) => `part_${id}`),
        ...Object.keys(SUPPLIES).map((id) => `supply_${id}`),
        ...STAGES.flat().map((slot) => `slot_${slot}`),
        ...REASONS.map((code) => `why_${code}`),
        ...NEEDS.map((code) => `need_${code}`),
        ...FAULTS.map((code) => `fault_${code}`),
    ]);
    const money = (minor) => formatMinor(minor, str('decsep'));
    const nameOf = (id) => (Object.prototype.hasOwnProperty.call(PARTS, id) ? str(`part_${id}`) : str(`supply_${id}`));
    const listed = (values, prefix) => values.map((value) => str(`${prefix}_${value}`)).join(', ');

    const requirements = [{label: str(`case_${box}`), value: money(CASES[box].price)}];
    if (spec.purpose !== undefined) {
        requirements.push({label: str('label_purpose'), value: str(`purpose_${spec.purpose}`)});
    }
    if (spec.budgetMinor !== undefined) {
        requirements.push({label: str('label_budget'), value: money(spec.budgetMinor)});
    }
    if (spec.mustHave && spec.mustHave.length) {
        requirements.push({label: str('label_musthave'), value: listed(spec.mustHave, 'has')});
    }
    if (spec.ports && spec.ports.length) {
        requirements.push({label: str('label_ports'), value: listed(spec.ports, 'port')});
    }
    const {html, js} = await Templates.renderForPromise('filter_archlab/build', {
        title,
        requirements,
        mode: str(constraints.mode === 'free' ? 'build_free' : 'build_guided'),
        esd: str('build_esd'),
        editable: !readonly,
        // In a question the check would give the mark away before the attempt is finished.
        checkable: !input,
        labels: {
            pick: str('build_pick'), tray: str('build_tray'), installed: str('build_installed'),
            check: str('build_check'), reset: str('build_reset'),
        },
    });
    await Templates.replaceNodeContents(element, html, js);

    const region = (name) => element.querySelector(`[data-region="${name}"]`);
    const update = draw(region('scene'), str('build_scene'), readonly);
    const first = input ? input.value || given : restored?.answer ?? given;
    let build = replay(config, parse(first));
    let chosen = null;
    let turn = 0;

    const say = (text) => {
        region('status').textContent = text;
    };
    const left = (id) => scene.stock.filter((part) => part === id).length - build.filter((e) => e.part === id).length;

    const showTray = () => {
        const tray = region('tray');
        if (!tray) {
            return;
        }
        tray.textContent = '';
        stock.concat(Object.keys(SUPPLIES)).forEach((id) => {
            const real = Object.prototype.hasOwnProperty.call(PARTS, id);
            const text = real ? `${nameOf(id)} · ${money(PARTS[id].price)} · ×${left(id)}` : nameOf(id);
            const node = button_(`btn btn-sm text-start ${id === chosen ? 'btn-primary' : 'btn-secondary'}`, text,
                {part: id});
            node.setAttribute('aria-pressed', String(id === chosen));
            node.disabled = real && left(id) === 0;
            tray.appendChild(node);
        });
        const turns = chosen && PARTS[chosen] ? TURNS[PARTS[chosen].type] : 0;
        const turner = region('turn');
        turner.textContent = '';
        if (turns) {
            turner.appendChild(button_('btn btn-sm btn-secondary', str('build_turn', turn * (360 / turns)), {action: 'turn'}));
        }
    };

    const show = () => {
        update((slot) => {
            const entry = build.find((e) => e.slot === slot);
            return {
                filled: !!entry,
                text: entry ? `${str(`slot_${slot}`)}: ${nameOf(entry.part)}` : str('build_slot_empty', str(`slot_${slot}`)),
            };
        });
        const list = region('installed');
        list.textContent = '';
        build.forEach((entry, index) => {
            const li = element_('li', '', '');
            li.appendChild(element_('span', '', `${str(`slot_${entry.slot}`)}: ${nameOf(entry.part)}`));
            if (!readonly) {
                const node = button_('btn btn-sm btn-link', str('build_remove'), {remove: index});
                node.setAttribute('aria-label', `${str('build_remove')}: ${nameOf(entry.part)}, ${str(`slot_${entry.slot}`)}`);
                li.appendChild(node);
            }
            list.appendChild(li);
        });
        if (!build.length) {
            list.appendChild(element_('li', 'filter-archlab-module', str('build_empty')));
        }
        const {price, draw: watts} = check(config, build);
        region('totals').textContent = `${str('build_price', money(price))} · ${str('build_watts', watts)}`;
        showTray();
    };

    // The result of the check, or any other message, no longer holds after a change.
    const changed = (text) => {
        if (input) {
            input.value = serialize(build);
            input.dispatchEvent(new Event('change', {bubbles: true}));
        }
        region('result')?.replaceChildren();
        say(text);
        show();
        notify();
    };

    const place = (slot) => {
        const there = build.find((e) => e.slot === slot);
        if (!chosen) {
            say(there ? `${str(`slot_${slot}`)}: ${nameOf(there.part)}` : str('build_pick'));
            return;
        }
        const entry = {part: chosen, slot, turn};
        const reason = refusal(config, build, entry);
        if (reason) {
            say(str(`why_${reason}`));
            return;
        }
        build.push(entry);
        const name = nameOf(chosen);
        chosen = null;
        turn = 0;
        changed(str('build_placed', name));
    };

    const verdict = () => {
        const result = check(config, build);
        const lines = [str('check_result', `${result.right} / ${result.total}`)]
            .concat(result.missing.map((code) => str(`need_${code}`)))
            .concat(result.problems.map((code) => str(`fault_${code}`)));
        if (lines.length === 1) {
            lines.push(str('build_ok'));
        }
        report(region('result'), lines);
    };

    element.addEventListener('click', (e) => {
        if (readonly) {
            return;
        }
        const slot = e.target.closest('[data-slot]');
        if (slot) {
            place(slot.dataset.slot);
            return;
        }
        const button = e.target.closest('button');
        if (!button) {
            return;
        }
        const {part, action} = button.dataset;
        if (part) {
            chosen = part === chosen ? null : part;
            turn = 0;
            showTray();
            element.querySelector(`[data-part="${part}"]`).focus();
        } else if (button.dataset.remove !== undefined) {
            const index = Number(button.dataset.remove);
            const name = nameOf(build[index].part);
            build = remove(config, build, index);
            changed(str('build_removed', name));
        } else if (action === 'turn') {
            turn = (turn + 1) % TURNS[PARTS[chosen].type];
            showTray();
            element.querySelector('[data-action="turn"]').focus();
        } else if (action === 'check') {
            verdict();
        } else if (action === 'reset') {
            build = replay(config, parse(given));
            chosen = null;
            changed(str('build_pick'));
        }
    });
    element.addEventListener('keydown', (e) => {
        const slot = e.target.closest('[data-slot]');
        if (slot && !readonly && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            place(slot.dataset.slot);
        }
    });
    show();
    return {get: () => ({answer: serialize(build)})};
};

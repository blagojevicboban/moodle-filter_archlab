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
 * The actions of the installation workspace as data, and the texts of its commands and assertions. Pure, tested in Node.
 *
 * @module     filter_archlab/modules/install_view-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {ACCOUNT_TYPES, CHECKS, DRIVER_ACTIONS, FILE_SYSTEMS, POLICIES, SETTINGS, SYSTEMS, TABLES, partitions, running,
    words} from '../engine/install-lazy';

const SWITCH = ['on', 'off'];
const POWER = ['ac', 'battery'];
const MODES = ['uefi', 'legacy'];
const FIRST = ['disk', 'usb'];

/** The device ids of all the computers. */
export const DEVICE_IDS = ['chipset', 'display', 'network', 'audio', 'printer', 'camera'];

/** The words of a value that have a translation, by kind: the string key is the prefix and the value. */
export const PREFIXES = {os: 'os_', family: 'manager_', onoff: 'value_', accounttype: 'accounttype_', device: 'dev_',
    setting: 'setting_', policy: 'policy_', language: 'language_', timezone: 'timezone_', netprofile: 'netprofile_',
    power: 'power_', first: 'first_', driveraction: 'driveraction_'};

/** Every value that is translated. */
export const TRANSLATED = {
    os: Object.keys(SYSTEMS), family: ['osw', 'osl'], onoff: SWITCH, accounttype: ACCOUNT_TYPES, device: DEVICE_IDS,
    setting: Object.keys(SETTINGS), policy: Object.keys(POLICIES), language: SETTINGS.language, timezone: SETTINGS.timezone,
    netprofile: SETTINGS.netprofile, power: POWER, first: FIRST, driveraction: DRIVER_ACTIONS,
};

const arg = (name, kind) => ({name, kind});

/**
 * What can be done, by tab: the first words of the command and the arguments that follow them. A kind is "text",
 * "value" (follows the key chosen before it) or a name of a list of choices.
 */
export const ACTIONS = {
    firmware: [
        {id: 'bootfirst', words: 'fw bootfirst', args: [arg('first', 'first')]},
        {id: 'bootusb', words: 'boot usb', args: [arg('os', 'os')]},
        {id: 'bootdisk', words: 'boot disk', args: []},
        {id: 'start', words: 'start', args: [arg('partition', 'entry')]},
        {id: 'fwmode', words: 'fw mode', args: [arg('mode', 'mode')]},
        {id: 'secureboot', words: 'fw secureboot', args: [arg('value', 'onoff')]},
        {id: 'power', words: 'power', args: [arg('source', 'power')]},
        {id: 'fwupdate', words: 'fw update', args: []},
    ],
    disks: [
        {id: 'table', words: 'table', args: [arg('disk', 'disk'), arg('table', 'table')]},
        {id: 'create', words: 'create', args: [arg('disk', 'disk'), arg('size', 'text'), arg('fs', 'fs'), arg('label', 'text')]},
        {id: 'delete', words: 'delete', args: [arg('partition', 'label')]},
        {id: 'format', words: 'format', args: [arg('partition', 'label'), arg('fs', 'fs')]},
        {id: 'shrink', words: 'shrink', args: [arg('partition', 'label'), arg('size', 'text')]},
        {id: 'extend', words: 'extend', args: [arg('partition', 'label'), arg('size', 'text')]},
        {id: 'mount', words: 'mount', args: [arg('partition', 'label'), arg('point', 'text')]},
    ],
    setup: [
        {id: 'install', words: 'install', args: [arg('partition', 'label')]},
        {id: 'repair', words: 'repair', args: []},
        {id: 'imagerestore', words: 'image restore', args: [arg('image', 'image')]},
    ],
    system: [
        {id: 'set', words: 'set', args: [arg('setting', 'setting'), arg('value', 'value')]},
        {id: 'bootdefault', words: 'bootdefault', args: [arg('partition', 'entry')]},
        {id: 'update', words: 'update', args: []},
        {id: 'upgrade', words: 'upgrade', args: [arg('os', 'os')]},
    ],
    accounts: [
        {id: 'accountadd', words: 'account add', args: [arg('name', 'text'), arg('type', 'accounttype'),
            arg('password', 'text')]},
        {id: 'accountpassword', words: 'account password', args: [arg('name', 'user'), arg('password', 'text')]},
        {id: 'accounttype', words: 'account type', args: [arg('name', 'user'), arg('type', 'accounttype')]},
        {id: 'accountdisable', words: 'account disable', args: [arg('name', 'user')]},
        {id: 'accountenable', words: 'account enable', args: [arg('name', 'user')]},
        {id: 'accountdelete', words: 'account delete', args: [arg('name', 'user')]},
        {id: 'groupadd', words: 'group add', args: [arg('group', 'text')]},
        {id: 'groupdelete', words: 'group delete', args: [arg('group', 'group')]},
        {id: 'memberadd', words: 'member add', args: [arg('name', 'user'), arg('group', 'group')]},
        {id: 'memberremove', words: 'member remove', args: [arg('name', 'user'), arg('group', 'group')]},
    ],
    policies: [
        {id: 'policy', words: 'policy', args: [arg('policy', 'policy'), arg('value', 'value')]},
    ],
    devices: [
        {id: 'driver', words: 'driver', args: [arg('driveraction', 'driveraction'), arg('device', 'device')]},
    ],
    maintenance: [
        {id: 'imagecreate', words: 'image create', args: [arg('image', 'text'), arg('disk', 'disk'),
            arg('partition', 'label')]},
        {id: 'backup', words: 'backup', args: [arg('from', 'label'), arg('to', 'label')]},
    ],
};

export const TABS = Object.keys(ACTIONS);
export const ALL_ACTIONS = TABS.flatMap((tab) => ACTIONS[tab]);
export const ARG_NAMES = [...new Set(ALL_ACTIONS.flatMap((a) => a.args.map((x) => x.name)))];

/**
 * The choices of an argument, or null when it is typed in.
 *
 * @param {string} kind
 * @param {Object} state
 * @param {string[]} before the values chosen before this one
 * @returns {{kind: string|null, values: string[]}|null} kind names the translation of the values
 */
export const choices = (kind, state, before) => {
    const system = running(state);
    const plain = (values) => ({kind: null, values});
    const named = (name) => ({kind: name, values: TRANSLATED[name]});
    if (kind === 'value') {
        const key = before[0];
        if (Object.prototype.hasOwnProperty.call(POLICIES, key)) {
            return key === 'complexity' ? named('onoff') : null;
        }
        if (!Array.isArray(SETTINGS[key])) {
            return null;
        }
        if (SETTINGS[key] === SETTINGS.autotime) {
            return named('onoff');
        }
        return ['language', 'timezone', 'netprofile'].includes(key) ? named(key) : plain(SETTINGS[key]);
    }
    const lists = {
        text: null,
        first: () => named('first'),
        os: () => named('os'),
        onoff: () => named('onoff'),
        power: () => named('power'),
        mode: () => plain(MODES),
        table: () => plain(TABLES),
        fs: () => plain(FILE_SYSTEMS),
        disk: () => plain(state.disks.map((d) => d.id)),
        label: () => plain(partitions(state).map((e) => e.part.label)),
        entry: () => plain(state.boot.entries),
        image: () => plain(state.images.map((i) => i.name)),
        user: () => plain(system ? system.accounts.map((a) => a.name) : []),
        group: () => plain(system ? system.groups : []),
        device: () => ({kind: 'device', values: system ? system.devices.map((d) => d.id) : []}),
        accounttype: () => named('accounttype'),
        setting: () => named('setting'),
        policy: () => named('policy'),
        driveraction: () => named('driveraction'),
    };
    return lists[kind] ? lists[kind]() : null;
};

/**
 * The translation of a value, or the value itself.
 *
 * @param {Function} str
 * @param {string|null} kind
 * @param {string} value
 * @returns {string}
 */
export const word = (str, kind, value) => (kind && TRANSLATED[kind].includes(value) ? str(PREFIXES[kind] + value) : value);

/**
 * The action of a command line and its values, null when no action writes it.
 *
 * @param {string} line
 * @returns {{action: Object, values: string[]}|null}
 */
export const actionOf = (line) => {
    const list = words(line);
    for (const action of ALL_ACTIONS) {
        const head = action.words.split(' ');
        if (head.every((w, i) => list[i] === w) && list.length === head.length + action.args.length) {
            return {action, values: list.slice(head.length)};
        }
    }
    return null;
};

/** The translation each argument kind of an assertion uses. */
const CHECK_KINDS = {os: 'os'};

/**
 * An assertion in words: the string chk_type with {1}, {2}, {3} filled in.
 *
 * @param {Function} str
 * @param {string} line
 * @returns {string}
 */
export const describeCheck = (str, line) => {
    const [type, ...args] = words(line);
    if (!Object.prototype.hasOwnProperty.call(CHECKS, type)) {
        return line;
    }
    const kinds = CHECKS[type][0];
    const shown = args.map((value, i) => {
        if (kinds[i] === CHECKS.manager[0][0]) {
            return word(str, 'family', value);
        }
        if (Array.isArray(kinds[i]) && SWITCH.includes(value)) {
            return word(str, 'onoff', value);
        }
        if (i === 1 && ['language', 'timezone', 'netprofile'].includes(type)) {
            return word(str, type, value);
        }
        if (i === 2 && type === 'usertype') {
            return word(str, 'accounttype', value);
        }
        if (i === 1 && ['device', 'deviceoff', 'driver'].includes(type)) {
            return word(str, 'device', value);
        }
        return word(str, CHECK_KINDS[kinds[i]] || null, value);
    });
    return shown.reduce((text, value, i) => text.split(`{${i + 1}}`).join(value), str(`chk_${type}`));
};

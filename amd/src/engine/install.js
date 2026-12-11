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
 * Installing and configuring an operating system: a computer in numbers that is changed by short commands, and
 * assertions about the state it ends in. The PHP twin is qtype_archlab\local\engine\install; both are tested with
 * tests/fixtures/install-vectors.json. The command language is in docs/SEMANTICS.md.
 *
 * Pure functions without Moodle imports.
 *
 * @module     filter_archlab/engine/install
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Most commands of one answer, and most characters of one command. */
export const MAX_COMMANDS = 200;
export const MAX_LINE = 100;
/** Most commands a scene runs before the student starts, and most assertions of a spec. */
export const MAX_SETUP = 100;
export const MAX_CHECKS = 40;

/**
 * The operating systems: family, memory in MB, disk and space taken in GB, processor width, whether the installer
 * wants UEFI with a TPM, whether the medium is signed for secure boot, and what it can be upgraded to.
 */
export const SYSTEMS = {
    'osw_11': {family: 'osw', ram: 4096, disk: 64, used: 30, bits: 64, uefi: true, tpm: true, signed: true, upgrade: null},
    'osw_10': {family: 'osw', ram: 2048, disk: 32, used: 25, bits: 32, uefi: false, tpm: false, signed: true, upgrade: 'osw_11'},
    'osl_24': {family: 'osl', ram: 2048, disk: 25, used: 12, bits: 64, uefi: false, tpm: false, signed: true, upgrade: null},
    'osl_light': {family: 'osl', ram: 512, disk: 8, used: 5, bits: 32, uefi: false, tpm: false, signed: false, upgrade: null},
};

/** The newest update level of every system and the newest firmware. */
export const LATEST_LEVEL = 3;
export const LATEST_FIRMWARE = 3;

/** The file system each family installs on. */
export const SYSTEM_FS = {osw: 'ntfs', osl: 'ext4'};

export const FILE_SYSTEMS = ['esp', 'ntfs', 'ext4', 'fat32', 'exfat', 'swap'];
export const TABLES = ['gpt', 'mbr'];

/** An MBR table reaches only this many GB and holds this many partitions. */
export const MBR_LIMIT = 2048;
export const MBR_PARTS = 4;
export const GPT_PARTS = 16;

const SWITCH = ['on', 'off'];

/** The settings of a running system: the values allowed, or "name" or "address". The first value is the one at the start. */
export const SETTINGS = {
    name: 'name',
    language: ['en', 'sr', 'sr_cyrl', 'hu', 'de'],
    timezone: ['london', 'belgrade', 'newyork', 'tokyo'],
    autotime: SWITCH,
    resolution: ['1024x768', '1366x768', '1920x1080', '2560x1440'],
    scale: ['100', '125', '150', '200'],
    netprofile: ['public', 'private'],
    dhcp: SWITCH,
    ip: 'address',
    mask: 'address',
    gateway: 'address',
    dns: 'address',
    firewall: SWITCH,
    sleep: ['15', '0', '5', '30', '60'],
};

/** The local policies and their largest value; complexity is on or off. */
export const POLICIES = {length: 20, complexity: 1, lockout: 20, maxage: 365, screenlock: 60};

export const ACCOUNT_TYPES = ['admin', 'standard'];
export const MAX_ACCOUNTS = 8;
export const MAX_GROUPS = 8;
export const MAX_IMAGES = 4;
export const DRIVER_ACTIONS = ['install', 'update', 'rollback', 'disable', 'enable'];

const disk = (id, size, table = null, parts = []) => ({id, size, table, parts});
const part = (label, fs, start, size, used = 0, data = false, system = null) => ({label, fs, start, size, used, data, system});

/**
 * A system as it is right after installing.
 *
 * @param {string} os
 * @param {Object} devices state by id, from the computer
 * @returns {Object}
 */
const fresh = (os, devices) => ({
    os,
    level: 1,
    settings: Object.fromEntries(Object.entries(SETTINGS)
        .map(([key, allowed]) => [key, Array.isArray(allowed) ? allowed[0] : ''])),
    accounts: [],
    groups: [],
    policies: {length: 0, complexity: 0, lockout: 0, maxage: 0, screenlock: 0},
    devices: Object.keys(devices).map((id) => ({id, state: devices[id], version: devices[id] === 'ok' ? 1 : 0})),
    mounts: [],
});

/** The ready computers an exercise can start from. */
export const COMPUTERS = {
    'new': {
        ram: 8192, bits: 64, tpm: true, power: 'ac', mode: 'uefi', secureboot: 'on',
        devices: {chipset: 'ok', display: 'basic', network: 'missing', audio: 'ok', printer: 'missing'},
        disks: () => [disk('d1', 500)],
    },
    old: {
        ram: 4096, bits: 64, tpm: false, power: 'ac', mode: 'legacy', secureboot: 'off',
        devices: {chipset: 'ok', display: 'basic', network: 'ok', audio: 'missing'},
        disks: () => [disk('d1', 160, 'mbr')],
    },
    laptop: {
        ram: 4096, bits: 64, tpm: true, power: 'battery', mode: 'uefi', secureboot: 'on',
        devices: {chipset: 'ok', display: 'ok', network: 'basic', audio: 'ok', camera: 'missing'},
        disks: () => [disk('d1', 256, 'gpt')],
    },
    netbook: {
        ram: 1024, bits: 32, tpm: false, power: 'ac', mode: 'legacy', secureboot: 'off',
        devices: {chipset: 'ok', display: 'basic', network: 'ok'},
        disks: () => [disk('d1', 32, 'mbr')],
    },
    office: {
        ram: 8192, bits: 64, tpm: true, power: 'ac', mode: 'uefi', secureboot: 'on',
        devices: {chipset: 'ok', display: 'ok', network: 'ok', audio: 'ok', printer: 'missing'},
        disks: (devices) => [
            disk('d1', 500, 'gpt', [part('efi', 'esp', 0, 1, 1),
                part('system', 'ntfs', 1, 399, 40, false, fresh('osw_10', devices)),
                part('data', 'ntfs', 400, 100, 60, true)]),
            disk('d2', 1000, 'gpt'),
        ],
    },
};

const LABEL = /^[a-z][a-z0-9_]{0,15}$/;
const NAME = /^[a-z][a-z0-9_-]{0,19}$/;
const COMPUTER_NAME = /^[A-Za-z0-9-]{1,15}$/;
const PASSWORD = /^[\x21-\x3a\x3c-\x7e]{1,32}$/;
const POINT = /^(\/[a-z0-9_]{0,15}|[D-Z]:)$/;
const NUMBER = /^(0|[1-9][0-9]{0,4})$/;
const OCTET = '(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])';
const ADDRESS = new RegExp(`^${OCTET}(\\.${OCTET}){3}$`);

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const number = (text) => (typeof text === 'string' && NUMBER.test(text) ? Number(text) : null);

/**
 * The state of a computer before any command. An unknown computer is read as the new one.
 *
 * @param {string} name
 * @returns {Object}
 */
export const initial = (name) => {
    const id = typeof name === 'string' && has(COMPUTERS, name) ? name : 'new';
    const computer = COMPUTERS[id];
    const disks = computer.disks(computer.devices);
    const installed = disks.flatMap((d) => d.parts).filter((p) => p.system).map((p) => p.label);
    return {
        computer: id,
        ram: computer.ram,
        bits: computer.bits,
        tpm: computer.tpm,
        power: computer.power,
        firmware: {mode: computer.mode, secureboot: computer.secureboot, bootfirst: 'disk', version: 1},
        disks,
        env: {type: 'off', value: ''},
        boot: installed.length
            ? {manager: 'osw', entries: installed, 'default': installed[0]}
            : {manager: '', entries: [], 'default': ''},
        images: [],
        backups: [],
    };
};

/**
 * Every partition with its disk.
 *
 * @param {Object} state
 * @returns {Array<{disk: Object, part: Object}>}
 */
export const partitions = (state) => state.disks.flatMap((d) => d.parts.map((p) => ({disk: d, part: p})));

const find = (state, label) => partitions(state).find((entry) => entry.part.label === label) || null;
const findDisk = (state, id) => state.disks.find((d) => d.id === id) || null;

/**
 * The running system, null when none runs.
 *
 * @param {Object} state
 * @returns {Object|null}
 */
export const running = (state) => {
    if (state.env.type !== 'os') {
        return null;
    }
    const entry = find(state, state.env.value);
    return entry ? entry.part.system : null;
};

/**
 * The reach of a disk in GB.
 *
 * @param {Object} d
 * @returns {number}
 */
const reach = (d) => (d.table === 'mbr' ? Math.min(d.size, MBR_LIMIT) : d.size);

/**
 * The unused stretches of a disk, in order.
 *
 * @param {Object} d
 * @returns {Array<{start: number, size: number}>}
 */
export const gaps = (d) => {
    const free = [];
    let at = 0;
    d.parts.forEach((p) => {
        if (p.start > at) {
            free.push({start: at, size: p.start - at});
        }
        at = p.start + p.size;
    });
    if (reach(d) > at) {
        free.push({start: at, size: reach(d) - at});
    }
    return free;
};

const familyOf = (os) => SYSTEMS[os].family;

/**
 * Take partitions that no longer hold a system out of the boot menu.
 *
 * @param {Object} state
 */
const tidyBoot = (state) => {
    const alive = partitions(state).filter((e) => e.part.system).map((e) => e.part.label);
    state.boot.entries = state.boot.entries.filter((label) => alive.includes(label));
    if (!state.boot.entries.includes(state.boot.default)) {
        state.boot.default = state.boot.entries[0] || '';
    }
    if (!state.boot.entries.length) {
        state.boot.manager = '';
    }
};

/**
 * Write the boot menu of a family: an osw loader lists only osw systems, an osl loader lists all.
 *
 * @param {Object} state
 * @param {string} family
 * @param {string} first label of the default entry
 */
const writeBoot = (state, family, first) => {
    const entries = partitions(state)
        .filter((e) => e.part.system && (family === 'osl' || familyOf(e.part.system.os) === 'osw'))
        .map((e) => e.part.label);
    state.boot = {manager: entries.length ? family : '', entries, 'default': entries.includes(first) ? first : entries[0] || ''};
};

/**
 * Whether the firmware can start from a disk with this partition table.
 *
 * @param {Object} state
 * @param {Object} d the disk
 * @returns {boolean}
 */
const modeFits = (state, d) => (state.firmware.mode === 'uefi' ? d.table === 'gpt' : d.table === 'mbr');

const startSystem = (state, label) => {
    const entry = find(state, label);
    if (!entry || !modeFits(state, entry.disk)) {
        return 'noboot';
    }
    state.env = {type: 'os', value: label};
    return null;
};

const firmwareCommand = (state, args) => {
    const [what, value] = args;
    if (what === 'update' && args.length === 1) {
        if (state.firmware.version >= LATEST_FIRMWARE) {
            return 'latest';
        }
        if (state.power !== 'ac') {
            return 'nopower';
        }
        state.firmware.version++;
        state.env = {type: 'off', value: ''};
        return null;
    }
    const allowed = {mode: ['uefi', 'legacy'], secureboot: SWITCH, bootfirst: ['disk', 'usb']};
    if (args.length !== 2 || !has(allowed, what) || !allowed[what].includes(value)) {
        return 'syntax';
    }
    state.firmware[what] = value;
    if (what === 'mode' && value === 'legacy') {
        state.firmware.secureboot = 'off';
    }
    if (what === 'secureboot' && value === 'on' && state.firmware.mode !== 'uefi') {
        state.firmware.secureboot = 'off';
        return 'needuefi';
    }
    state.env = {type: 'off', value: ''};
    return null;
};

const bootCommand = (state, args) => {
    if (args[0] === 'disk' && args.length === 1) {
        return state.boot.default ? startSystem(state, state.boot.default) : 'noboot';
    }
    const os = args[1];
    if (args[0] !== 'usb' || args.length !== 2 || !has(SYSTEMS, os)) {
        return 'syntax';
    }
    if (state.firmware.bootfirst !== 'usb') {
        return 'bootorder';
    }
    if (state.firmware.secureboot === 'on' && !SYSTEMS[os].signed) {
        return 'secureboot';
    }
    if (state.bits < SYSTEMS[os].bits) {
        return 'cpu';
    }
    state.env = {type: 'setup', value: os};
    return null;
};

/**
 * Whether a partition may not be changed because the running system is on it.
 *
 * @param {Object} state
 * @param {Object} p the partition
 * @returns {boolean}
 */
const inUse = (state, p) => state.env.type === 'os' && state.env.value === p.label;

const tableCommand = (state, args) => {
    const d = findDisk(state, args[0]);
    if (args.length !== 2 || !TABLES.includes(args[1])) {
        return 'syntax';
    }
    if (!d) {
        return 'nodisk';
    }
    if (d.parts.some((p) => inUse(state, p))) {
        return 'inuse';
    }
    d.table = args[1];
    d.parts = [];
    tidyBoot(state);
    return null;
};

const createCommand = (state, args) => {
    const [id, sizeText, fs, label] = args;
    const size = number(sizeText);
    if (args.length !== 4 || !size || !FILE_SYSTEMS.includes(fs) || !LABEL.test(label)) {
        return 'syntax';
    }
    const d = findDisk(state, id);
    if (!d) {
        return 'nodisk';
    }
    if (!d.table) {
        return 'notable';
    }
    if (find(state, label)) {
        return 'label';
    }
    if (d.parts.length >= (d.table === 'mbr' ? MBR_PARTS : GPT_PARTS)) {
        return 'partlimit';
    }
    const gap = gaps(d).find((g) => g.size >= size);
    if (!gap) {
        return 'nospace';
    }
    d.parts.push(part(label, fs, gap.start, size));
    d.parts.sort((a, b) => a.start - b.start);
    return null;
};

const mountCommand = (state, p, point) => {
    if (!POINT.test(point)) {
        return 'syntax';
    }
    const system = running(state);
    if (inUse(state, p) || p.fs === 'esp' || p.fs === 'swap') {
        return 'inuse';
    }
    system.mounts = system.mounts.filter((m) => m.point !== point && m.label !== p.label);
    system.mounts.push({point, label: p.label});
    return null;
};

/**
 * Delete or format a partition.
 *
 * @param {Object} state
 * @param {string} command
 * @param {Object} entry disk and part
 * @param {string} fs
 * @returns {string|null}
 */
const eraseCommand = (state, command, entry, fs) => {
    const {disk: d, part: p} = entry;
    if (command === 'format' && !FILE_SYSTEMS.includes(fs)) {
        return 'syntax';
    }
    if (inUse(state, p)) {
        return 'inuse';
    }
    if (command === 'delete') {
        d.parts = d.parts.filter((other) => other !== p);
    } else {
        Object.assign(p, {fs, used: 0, data: false, system: null});
    }
    tidyBoot(state);
    return null;
};

/**
 * Shrink or extend a partition.
 *
 * @param {string} command
 * @param {Object} entry disk and part
 * @param {number} size
 * @returns {string|null}
 */
const resizeCommand = (command, entry, size) => {
    const {disk: d, part: p} = entry;
    if (!size) {
        return 'syntax';
    }
    if (command === 'shrink') {
        if (size >= p.size) {
            return 'syntax';
        }
        if (size < p.used + (p.used ? 1 : 0)) {
            return 'toofull';
        }
    } else {
        if (size <= p.size) {
            return 'syntax';
        }
        const gap = gaps(d).find((g) => g.start === p.start + p.size);
        if (!gap || gap.size < size - p.size) {
            return 'nospace';
        }
    }
    p.size = size;
    return null;
};

const partitionCommand = (state, command, args) => {
    const entry = find(state, args[0]);
    if (args.length !== (command === 'delete' ? 1 : 2)) {
        return 'syntax';
    }
    if (!entry) {
        return 'nopart';
    }
    if (command === 'mount') {
        return mountCommand(state, entry.part, args[1]);
    }
    if (command === 'delete' || command === 'format') {
        return eraseCommand(state, command, entry, args[1]);
    }
    return resizeCommand(command, entry, number(args[1]));
};

/**
 * Why a system cannot be put on this computer, or null.
 *
 * @param {Object} state
 * @param {string} os
 * @returns {string|null}
 */
const requirements = (state, os) => {
    const spec = SYSTEMS[os];
    if (state.bits < spec.bits) {
        return 'cpu';
    }
    if (state.ram < spec.ram) {
        return 'ram';
    }
    if (spec.tpm && !state.tpm) {
        return 'tpm';
    }
    return spec.uefi && state.firmware.mode !== 'uefi' ? 'needuefi' : null;
};

const installCommand = (state, args) => {
    const os = state.env.value;
    const entry = find(state, args[0]);
    if (args.length !== 1) {
        return 'syntax';
    }
    if (!entry) {
        return 'nopart';
    }
    const {disk: d, part: p} = entry;
    const unmet = requirements(state, os);
    if (unmet) {
        return unmet;
    }
    if (!modeFits(state, d)) {
        return 'tablemode';
    }
    if (state.firmware.mode === 'uefi' && !d.parts.some((other) => other.fs === 'esp')) {
        return 'noesp';
    }
    if (p.fs !== SYSTEM_FS[familyOf(os)]) {
        return 'filesystem';
    }
    if (p.size < SYSTEMS[os].disk) {
        return 'small';
    }
    if (p.data || p.system) {
        // Installing over files or over a system needs the partition to be formatted first.
        return 'notempty';
    }
    p.system = fresh(os, COMPUTERS[state.computer].devices);
    p.used = SYSTEMS[os].used;
    writeBoot(state, familyOf(os), p.label);
    state.env = {type: 'os', value: p.label};
    state.firmware.bootfirst = 'disk';
    return null;
};

/**
 * Whether a password obeys the policies of a system; "-" is no password.
 *
 * @param {Object} system
 * @param {string} password
 * @returns {string|null}
 */
const passwordError = (system, password) => {
    if (password !== '-' && !PASSWORD.test(password)) {
        return 'syntax';
    }
    const text = password === '-' ? '' : password;
    if (text.length < system.policies.length) {
        return 'tooshort';
    }
    if (system.policies.complexity) {
        const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((kind) => kind.test(text)).length;
        if (kinds < 3) {
            return 'simple';
        }
    }
    return null;
};

const admins = (system) => system.accounts.filter((a) => a.type === 'admin' && a.enabled);

const addAccount = (system, name, type, password) => {
    if (!ACCOUNT_TYPES.includes(type)) {
        return 'syntax';
    }
    if (system.accounts.some((a) => a.name === name)) {
        return 'exists';
    }
    if (system.accounts.length >= MAX_ACCOUNTS) {
        return 'toomany';
    }
    if (!system.accounts.length && type !== 'admin') {
        return 'firstadmin';
    }
    const error = passwordError(system, password);
    if (error) {
        return error;
    }
    system.accounts.push({name, type, password: password !== '-', enabled: true, groups: []});
    return null;
};

/**
 * Change, disable or delete an account that exists.
 *
 * @param {Object} system
 * @param {string} action
 * @param {Object} account
 * @param {string} value
 * @returns {string|null}
 */
const changeAccount = (system, action, account, value) => {
    const lastAdmin = admins(system).length === 1 && admins(system)[0] === account;
    if (action === 'password') {
        const error = passwordError(system, value);
        if (error) {
            return error;
        }
        account.password = value !== '-';
    } else if (action === 'type') {
        if (!ACCOUNT_TYPES.includes(value)) {
            return 'syntax';
        }
        if (lastAdmin && value !== 'admin') {
            return 'lastadmin';
        }
        account.type = value;
    } else if (action === 'enable') {
        account.enabled = true;
    } else {
        if (lastAdmin) {
            return 'lastadmin';
        }
        if (action === 'disable') {
            account.enabled = false;
        } else {
            system.accounts = system.accounts.filter((a) => a !== account);
        }
    }
    return null;
};

const accountCommand = (system, args) => {
    const [action, name, extra, password] = args;
    const sizes = {add: 4, 'delete': 2, type: 3, disable: 2, enable: 2, password: 3};
    if (!has(sizes, action) || args.length !== sizes[action] || !NAME.test(name)) {
        return 'syntax';
    }
    if (action === 'add') {
        return addAccount(system, name, extra, password);
    }
    const account = system.accounts.find((a) => a.name === name);
    return account ? changeAccount(system, action, account, extra) : 'nouser';
};

const groupCommand = (system, args) => {
    const [action, name] = args;
    if (args.length !== 2 || !['add', 'delete'].includes(action) || !NAME.test(name)) {
        return 'syntax';
    }
    if (action === 'add') {
        if (system.groups.includes(name)) {
            return 'exists';
        }
        if (system.groups.length >= MAX_GROUPS) {
            return 'toomany';
        }
        system.groups.push(name);
        return null;
    }
    if (!system.groups.includes(name)) {
        return 'nogroup';
    }
    system.groups = system.groups.filter((g) => g !== name);
    system.accounts.forEach((a) => {
        a.groups = a.groups.filter((g) => g !== name);
    });
    return null;
};

const memberCommand = (system, args) => {
    const [action, name, group] = args;
    if (args.length !== 3 || !['add', 'remove'].includes(action)) {
        return 'syntax';
    }
    const account = system.accounts.find((a) => a.name === name);
    if (!account) {
        return 'nouser';
    }
    if (!system.groups.includes(group)) {
        return 'nogroup';
    }
    account.groups = account.groups.filter((g) => g !== group);
    if (action === 'add') {
        account.groups.push(group);
    }
    return null;
};

/**
 * Whether a value is one a setting takes.
 *
 * @param {string} key
 * @param {string} value
 * @returns {boolean}
 */
export const validSetting = (key, value) => {
    if (!has(SETTINGS, key) || typeof value !== 'string') {
        return false;
    }
    if (SETTINGS[key] === 'name') {
        return COMPUTER_NAME.test(value);
    }
    return SETTINGS[key] === 'address' ? ADDRESS.test(value) : SETTINGS[key].includes(value);
};

const setCommand = (system, args) => {
    const [key, value] = args;
    if (args.length !== 2 || !validSetting(key, value)) {
        return 'syntax';
    }
    if (['ip', 'mask', 'gateway', 'dns'].includes(key) && system.settings.dhcp === 'on') {
        return 'dhcp';
    }
    system.settings[key] = value;
    return null;
};

const policyValue = (key, text) => {
    if (key === 'complexity') {
        return SWITCH.includes(text) ? Number(text === 'on') : null;
    }
    const value = number(text);
    return value !== null && has(POLICIES, key) && value <= POLICIES[key] ? value : null;
};

const policyCommand = (system, args) => {
    const [key, text] = args;
    const value = args.length === 2 ? policyValue(key, text) : null;
    if (value === null) {
        return 'syntax';
    }
    system.policies[key] = value;
    return null;
};

const driverCommand = (system, args) => {
    const [action, id] = args;
    if (args.length !== 2 || !DRIVER_ACTIONS.includes(action)) {
        return 'syntax';
    }
    const device = system.devices.find((d) => d.id === id);
    if (!device) {
        return 'nodevice';
    }
    if (action === 'install') {
        if (device.version > 0 && device.state !== 'basic') {
            return 'exists';
        }
        Object.assign(device, {state: 'ok', version: 1});
    } else if (action === 'update') {
        if (device.state !== 'ok') {
            return 'nodriver';
        }
        if (device.version >= LATEST_LEVEL) {
            return 'latest';
        }
        device.version++;
    } else if (action === 'rollback') {
        if (device.state !== 'ok' || device.version < 2) {
            return 'nodriver';
        }
        device.version--;
    } else if (action === 'disable') {
        if (device.state === 'disabled') {
            return 'exists';
        }
        device.state = 'disabled';
    } else {
        if (device.state !== 'disabled') {
            return 'exists';
        }
        device.state = device.version > 0 ? 'ok' : 'missing';
    }
    return null;
};

const updateCommand = (system, args) => {
    if (args.length) {
        return 'syntax';
    }
    if (system.level >= LATEST_LEVEL) {
        return 'latest';
    }
    system.level++;
    return null;
};

const upgradeCommand = (state, system, args) => {
    const os = args[0];
    if (args.length !== 1 || !has(SYSTEMS, os)) {
        return 'syntax';
    }
    if (SYSTEMS[system.os].upgrade !== os) {
        return 'noupgrade';
    }
    const unmet = requirements(state, os);
    if (unmet) {
        return unmet;
    }
    const p = find(state, state.env.value).part;
    if (p.size < SYSTEMS[os].disk) {
        return 'small';
    }
    p.used += SYSTEMS[os].used - SYSTEMS[system.os].used;
    system.os = os;
    system.level = 1;
    return null;
};

const copy = (value) => JSON.parse(JSON.stringify(value));

const imageCommand = (state, args) => {
    const [action, name] = args;
    const image = state.images.find((i) => i.name === name);
    if (action === 'restore' && args.length === 2) {
        if (state.env.type !== 'setup') {
            return 'needsetup';
        }
        if (!image) {
            return 'noimage';
        }
        const d = findDisk(state, image.disk);
        // A partition made since the image was taken may carry the same name on another disk.
        if (image.parts.some((p) => find(state, p.label) && find(state, p.label).disk !== d)) {
            return 'label';
        }
        d.table = image.table;
        d.parts = copy(image.parts);
        state.boot = copy(image.boot);
        tidyBoot(state);
        return null;
    }
    if (action !== 'create' || args.length !== 4 || !LABEL.test(name)) {
        return 'syntax';
    }
    if (state.env.type === 'off') {
        return 'notrunning';
    }
    const source = findDisk(state, args[2]);
    const target = find(state, args[3]);
    if (!source) {
        return 'nodisk';
    }
    if (!target) {
        return 'nopart';
    }
    if (target.disk === source) {
        return 'samedisk';
    }
    if (image) {
        return 'exists';
    }
    if (state.images.length >= MAX_IMAGES) {
        return 'toomany';
    }
    const size = source.parts.reduce((sum, p) => sum + p.used, 0);
    if (target.part.used + size > target.part.size) {
        return 'nospace';
    }
    target.part.used += size;
    target.part.data = true;
    state.images.push({name, disk: source.id, on: target.part.label, table: source.table, parts: copy(source.parts),
        boot: copy(state.boot)});
    return null;
};

const backupCommand = (state, args) => {
    if (args.length !== 2) {
        return 'syntax';
    }
    const from = find(state, args[0]);
    const to = find(state, args[1]);
    if (!from || !to) {
        return 'nopart';
    }
    if (from.part === to.part) {
        return 'samedisk';
    }
    if (to.part.fs === 'esp' || to.part.fs === 'swap' || to.part.used + from.part.used > to.part.size) {
        return 'nospace';
    }
    to.part.used += from.part.used;
    to.part.data = true;
    state.backups.push({from: from.part.label, to: to.part.label, otherDisk: from.disk !== to.disk});
    return null;
};

/** Commands of the system that runs. */
const SYSTEM_COMMANDS = {set: setCommand, account: accountCommand, group: groupCommand, member: memberCommand,
    policy: policyCommand, driver: driverCommand, update: updateCommand};

/**
 * The words of a command line.
 *
 * @param {string} line
 * @returns {string[]}
 */
export const words = (line) => (typeof line === 'string' && line.length <= MAX_LINE
    ? line.split(/[ \t\r\n]+/).filter((word) => word !== '') : []);

/**
 * The commands on disks, from the installer or a running system.
 *
 * @param {Object} state
 * @param {string} command
 * @param {string[]} args
 * @returns {string|null}
 */
const diskCommand = (state, command, args) => {
    if (state.env.type === 'off') {
        return 'notrunning';
    }
    if (command === 'table') {
        return tableCommand(state, args);
    }
    return command === 'create' ? createCommand(state, args) : partitionCommand(state, command, args);
};

/**
 * The commands of the installer alone.
 *
 * @param {Object} state
 * @param {string} command
 * @param {string[]} args
 * @returns {string|null}
 */
const setupCommand = (state, command, args) => {
    if (state.env.type !== 'setup') {
        return 'needsetup';
    }
    if (command === 'install') {
        return installCommand(state, args);
    }
    if (args.length) {
        return 'syntax';
    }
    writeBoot(state, familyOf(state.env.value), state.boot.default);
    return state.boot.entries.length ? null : 'noboot';
};

const bootDefault = (state, args) => {
    if (args.length !== 1) {
        return 'syntax';
    }
    if (!state.boot.entries.includes(args[0])) {
        return 'noboot';
    }
    state.boot.default = args[0];
    return null;
};

/**
 * The commands that need a running system.
 *
 * @param {Object} state
 * @param {string} command
 * @param {string[]} args
 * @returns {string|null}
 */
const systemCommand = (state, command, args) => {
    if (!has(SYSTEM_COMMANDS, command) && !['mount', 'upgrade', 'backup', 'bootdefault'].includes(command)) {
        return 'syntax';
    }
    const system = running(state);
    if (!system) {
        return 'needos';
    }
    if (command === 'mount') {
        return partitionCommand(state, command, args);
    }
    if (command === 'upgrade') {
        return upgradeCommand(state, system, args);
    }
    if (command === 'backup') {
        return backupCommand(state, args);
    }
    return command === 'bootdefault' ? bootDefault(state, args) : SYSTEM_COMMANDS[command](system, args);
};

const dispatch = (state, command, args) => {
    if (command === 'power') {
        if (args.length !== 1 || !['ac', 'battery'].includes(args[0])) {
            return 'syntax';
        }
        if (args[0] === 'battery' && state.computer !== 'laptop') {
            return 'nobattery';
        }
        state.power = args[0];
        return null;
    }
    if (command === 'fw') {
        return firmwareCommand(state, args);
    }
    if (command === 'boot') {
        return bootCommand(state, args);
    }
    if (command === 'start') {
        if (args.length !== 1) {
            return 'syntax';
        }
        return state.boot.entries.includes(args[0]) ? startSystem(state, args[0]) : 'noboot';
    }
    if (command === 'image') {
        return imageCommand(state, args);
    }
    if (['table', 'create', 'delete', 'format', 'shrink', 'extend'].includes(command)) {
        return diskCommand(state, command, args);
    }
    if (command === 'install' || command === 'repair') {
        return setupCommand(state, command, args);
    }
    return systemCommand(state, command, args);
};

/**
 * Carry out one command. A refused command leaves the state as it was.
 *
 * @param {Object} state changed in place
 * @param {string} line
 * @returns {string|null} why it was refused, null when it was done
 */
export const apply = (state, line) => {
    const [command, ...args] = words(line);
    return command === undefined ? 'syntax' : dispatch(state, command, args);
};

/**
 * Carry out the commands in order; refused ones are skipped.
 *
 * @param {Object} state changed in place
 * @param {string[]} lines
 * @returns {Object} the state
 */
export const run = (state, lines) => {
    lines.slice(0, MAX_COMMANDS).forEach((line) => apply(state, line));
    return state;
};

/**
 * The computer of a scene as the student gets it: after the setup commands, switched off.
 *
 * @param {Object} scene computer and setup
 * @returns {Object}
 */
export const prepare = (scene) => {
    const state = initial(scene?.computer);
    run(state, Array.isArray(scene?.setup) ? scene.setup.slice(0, MAX_SETUP) : []);
    state.env = {type: 'off', value: ''};
    return state;
};

/**
 * The commands of an answer held as text, one per line or separated by semicolons.
 *
 * @param {string} text
 * @returns {string[]}
 */
export const parse = (text) => (typeof text === 'string'
    ? text.split(/[;\r\n]+/).map((line) => line.trim()).filter((line) => line !== '').slice(0, MAX_COMMANDS) : []);

export const serialize = (lines) => lines.join(';');

const systems = (state) => partitions(state).filter((e) => e.part.system)
    .map((e) => ({disk: e.disk, part: e.part, system: e.part.system}));

/**
 * Whether any installed copy of a system passes a test.
 *
 * @param {Object} state
 * @param {string} os
 * @param {Function} test
 * @returns {boolean}
 */
const some = (state, os, test) => systems(state).some((e) => e.system.os === os && test(e));
const account = (system, name) => system.accounts.find((a) => a.name === name);
const device = (system, id) => system.devices.find((d) => d.id === id);

/**
 * The kinds of assertion: the kinds of their arguments and the test. An argument kind is one of
 * disk, label, os, num, fs, word, or a list of the words allowed.
 */
export const CHECKS = {
    // Disks and partitions.
    table: [['disk', TABLES], (s, [d, t]) => findDisk(s, d)?.table === t],
    partcount: [['disk', 'num'], (s, [d, n]) => findDisk(s, d)?.parts.length === Number(n)],
    haspart: [['disk', FILE_SYSTEMS, 'num'],
        (s, [d, fs, n]) => !!findDisk(s, d)?.parts.some((p) => p.fs === fs && p.size >= Number(n))],
    esp: [['disk'], (s, [d]) => !!findDisk(s, d)?.parts.some((p) => p.fs === 'esp')],
    swap: [['num'], (s, [n]) => partitions(s).some((e) => e.part.fs === 'swap' && e.part.size >= Number(n))],
    free: [['disk', 'num'], (s, [d, n]) => !!findDisk(s, d)
        && gaps(findDisk(s, d)).reduce((sum, g) => sum + g.size, 0) >= Number(n)],
    fs: [['label', FILE_SYSTEMS], (s, [l, fs]) => find(s, l)?.part.fs === fs],
    size: [['label', 'num', 'num'], (s, [l, min, max]) => {
        const p = find(s, l)?.part;
        return !!p && p.size >= Number(min) && p.size <= Number(max);
    }],
    mounted: [['os', 'label', 'word'], (s, [os, l, at]) => some(s, os,
        (e) => e.system.mounts.some((m) => m.label === l && m.point === at))],
    kept: [['label'], (s, [l]) => !!find(s, l)?.part.data],
    gone: [['label'], (s, [l]) => !find(s, l)],
    // Systems.
    installed: [['os'], (s, [os]) => some(s, os, () => true)],
    notinstalled: [['os'], (s, [os]) => !some(s, os, () => true)],
    oscount: [['num'], (s, [n]) => systems(s).length === Number(n)],
    ossize: [['os', 'num'], (s, [os, n]) => some(s, os, (e) => e.part.size >= Number(n))],
    osdisk: [['os', 'disk'], (s, [os, d]) => some(s, os, (e) => e.disk.id === d)],
    ospart: [['os', 'label'], (s, [os, l]) => some(s, os, (e) => e.part.label === l)],
    level: [['os', 'num'], (s, [os, n]) => some(s, os, (e) => e.system.level >= Number(n))],
    // Starting.
    bootentry: [['os'], (s, [os]) => some(s, os, (e) => s.boot.entries.includes(e.part.label))],
    bootdefault: [['os'], (s, [os]) => some(s, os, (e) => s.boot.default === e.part.label)],
    manager: [[['osw', 'osl']], (s, [family]) => s.boot.manager === family],
    fwmode: [[['uefi', 'legacy']], (s, [mode]) => s.firmware.mode === mode],
    secureboot: [[SWITCH], (s, [value]) => s.firmware.secureboot === value],
    bootfirst: [[['disk', 'usb']], (s, [value]) => s.firmware.bootfirst === value],
    fwversion: [['num'], (s, [n]) => s.firmware.version >= Number(n)],
    // Settings: one kind of assertion for every setting.
    ...Object.fromEntries(Object.keys(SETTINGS).map((key) => [key,
        [['os', 'word'], (s, [os, value]) => some(s, os, (e) => e.system.settings[key] === value)]])),
    // Accounts and groups.
    user: [['os', 'word'], (s, [os, name]) => some(s, os, (e) => !!account(e.system, name))],
    nouser: [['os', 'word'], (s, [os, name]) => some(s, os, (e) => !account(e.system, name))],
    usertype: [['os', 'word', ACCOUNT_TYPES], (s, [os, name, type]) => some(s, os,
        (e) => account(e.system, name)?.type === type)],
    userdisabled: [['os', 'word'], (s, [os, name]) => some(s, os, (e) => account(e.system, name)?.enabled === false)],
    userenabled: [['os', 'word'], (s, [os, name]) => some(s, os, (e) => account(e.system, name)?.enabled === true)],
    haspassword: [['os', 'word'], (s, [os, name]) => some(s, os, (e) => !!account(e.system, name)?.password)],
    group: [['os', 'word'], (s, [os, g]) => some(s, os, (e) => e.system.groups.includes(g))],
    nogroup: [['os', 'word'], (s, [os, g]) => some(s, os, (e) => !e.system.groups.includes(g))],
    member: [['os', 'word', 'word'], (s, [os, name, g]) => some(s, os, (e) => !!account(e.system, name)?.groups.includes(g))],
    notmember: [['os', 'word', 'word'], (s, [os, name, g]) => some(s, os,
        (e) => !!account(e.system, name) && !account(e.system, name).groups.includes(g))],
    // Policies.
    minlength: [['os', 'num'], (s, [os, n]) => some(s, os, (e) => e.system.policies.length >= Number(n))],
    complexity: [['os', SWITCH], (s, [os, value]) => some(s, os,
        (e) => e.system.policies.complexity === Number(value === 'on'))],
    ...Object.fromEntries(['lockout', 'maxage', 'screenlock'].map((key) => [key, [['os', 'num'],
        (s, [os, n]) => some(s, os, (e) => e.system.policies[key] >= 1 && e.system.policies[key] <= Number(n))]])),
    // Devices.
    device: [['os', 'word'], (s, [os, id]) => some(s, os, (e) => device(e.system, id)?.state === 'ok')],
    deviceoff: [['os', 'word'], (s, [os, id]) => some(s, os, (e) => device(e.system, id)?.state === 'disabled')],
    driver: [['os', 'word', 'num'], (s, [os, id, n]) => some(s, os,
        (e) => device(e.system, id)?.state === 'ok' && device(e.system, id).version === Number(n))],
    // Images and backups.
    image: [['word'], (s, [name]) => s.images.some((i) => i.name === name)],
    backup: [['label', 'label'], (s, [from, to]) => s.backups.some((b) => b.from === from && b.to === to)],
    safebackup: [['label'], (s, [from]) => s.backups.some((b) => b.from === from && b.otherDisk)],
};

const argumentFits = (kind, value) => {
    if (Array.isArray(kind)) {
        return kind.includes(value);
    }
    if (kind === 'num') {
        return number(value) !== null;
    }
    if (kind === 'os') {
        return has(SYSTEMS, value);
    }
    return kind === 'disk' ? /^d[1-9]$/.test(value) : value.length <= 32;
};

/**
 * The parts of an assertion, null when it is not one.
 *
 * @param {string} line
 * @returns {{type: string, args: string[]}|null}
 */
export const parseCheck = (line) => {
    const [type, ...args] = words(line);
    if (type === undefined || !has(CHECKS, type)) {
        return null;
    }
    const kinds = CHECKS[type][0];
    return args.length === kinds.length && kinds.every((kind, i) => argumentFits(kind, args[i])) ? {type, args} : null;
};

/**
 * Judge a state against the assertions of a spec; one that cannot be read is never met.
 *
 * @param {Object} state
 * @param {string[]} checks
 * @returns {{results: boolean[], right: number, total: number}}
 */
export const evaluate = (state, checks) => {
    const results = checks.slice(0, MAX_CHECKS).map((line) => {
        const check = parseCheck(line);
        return !!check && !!CHECKS[check.type][1](state, check.args);
    });
    return {results, right: results.filter(Boolean).length, total: Math.max(1, results.length)};
};

/**
 * Judge the answer to an exercise.
 *
 * @param {Object} config an install scenario
 * @param {string[]} commands
 * @returns {{results: boolean[], right: number, total: number}}
 */
export const check = (config, commands) => evaluate(run(prepare(config.scene), commands), config.spec?.checks || []);

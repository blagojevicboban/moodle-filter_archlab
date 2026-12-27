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
 * Assertion definitions and evaluator for the OS installation simulator (60 check kinds).
 *
 * @module     filter_archlab/engine/install_checks-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Build the assertion table, parser and evaluator bound to the install engine helpers.
 *
 * @param {Object} deps engine constants and state lookup helpers
 * @returns {{CHECKS: Object, parseCheck: Function, evaluate: Function}}
 */
export const createCheckEvaluator = (deps) => {
    const {
        find, findDisk, gaps, partitions, words, number, has,
        SYSTEMS, TABLES, FILE_SYSTEMS, SETTINGS, ACCOUNT_TYPES, SWITCH, MAX_CHECKS,
    } = deps;

    const systems = (state) => partitions(state).filter((e) => e.part.system)
        .map((e) => ({disk: e.disk, part: e.part, system: e.part.system}));

    const some = (state, os, test) => systems(state).some((e) => e.system.os === os && test(e));
    const account = (system, name) => system.accounts.find((a) => a.name === name);
    const device = (system, id) => system.devices.find((d) => d.id === id);

    const CHECKS = {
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

    const parseCheck = (line) => {
        const [type, ...args] = words(line);
        if (type === undefined || !has(CHECKS, type)) {
            return null;
        }
        const kinds = CHECKS[type][0];
        return args.length === kinds.length && kinds.every((kind, i) => argumentFits(kind, args[i])) ? {type, args} : null;
    };

    const evaluate = (state, checks) => {
        const results = checks.slice(0, MAX_CHECKS).map((line) => {
            const c = parseCheck(line);
            return !!c && !!CHECKS[c.type][1](state, c.args);
        });
        return {results, right: results.filter(Boolean).length, total: Math.max(1, results.length)};
    };

    return {CHECKS, parseCheck, evaluate};
};

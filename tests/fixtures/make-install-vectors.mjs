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
 * Writes the cases the JavaScript and the PHP engine of installation are tested with.
 * Run: node tests/fixtures/make-install-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import * as engine from '../../amd/src/engine/install-lazy.js';
import {SOLUTIONS} from './install-solutions.mjs';
import {presetById} from '../../amd/src/presets-lazy.js';

let state = 7013;
const random = (limit) => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % limit;
};
const pick = (list) => list[random(list.length)];

const LABELS = ['efi', 'system', 'data', 'linux', 'win', 'swap', 'copy', 'backup'];
const OS = Object.keys(engine.SYSTEMS);
const FS = engine.FILE_SYSTEMS;
const PASSWORDS = ['-', 'abc', 'Abc12345', 'dugalozinka', 'Ab1!', 'x;y'];
const NAMES = ['ana', 'pera', 'admin', 'gost', 'Bad'];
const GROUPS = ['nastava', 'dev'];
const DEVICES = ['chipset', 'display', 'network', 'audio', 'printer', 'camera'];
const SIZES = ['1', '2', '8', '25', '40', '64', '100', '200', '399', '500', '1000', '3000', '0', '07'];
const value = (key) => {
    const allowed = engine.SETTINGS[key];
    if (Array.isArray(allowed)) {
        return pick([...allowed, 'x']);
    }
    return allowed === 'name' ? pick(['PC-1', 'bad_name']) : pick(['192.168.1.5', '255.255.255.0', '8.8.8.8', '1.2.3.256']);
};

// Commands weighted towards the ones that move an exercise on.
const command = () => pick([
    () => `fw bootfirst ${pick(['usb', 'usb', 'disk'])}`,
    () => `fw ${pick(['mode uefi', 'mode legacy', 'secureboot on', 'secureboot off', 'update', 'x'])}`,
    () => `power ${pick(['ac', 'battery'])}`,
    () => `boot usb ${pick(OS)}`,
    () => `boot usb ${pick(OS)}`,
    () => 'boot disk',
    () => `start ${pick(LABELS)}`,
    () => `table ${pick(['d1', 'd1', 'd2', 'd3'])} ${pick(['gpt', 'mbr'])}`,
    () => `create ${pick(['d1', 'd1', 'd2'])} ${pick(SIZES)} ${pick(FS)} ${pick(LABELS)}`,
    () => `create d1 ${pick(SIZES)} ${pick(['esp', 'ntfs', 'ext4'])} ${pick(LABELS)}`,
    () => `delete ${pick(LABELS)}`,
    () => `format ${pick(LABELS)} ${pick(FS)}`,
    () => `${pick(['shrink', 'extend'])} ${pick(LABELS)} ${pick(SIZES)}`,
    () => `install ${pick(LABELS)}`,
    () => `install ${pick(['system', 'linux', 'win'])}`,
    () => 'repair',
    () => `mount ${pick(LABELS)} ${pick(['/home', '/data', 'D:', 'E:', 'x'])}`,
    () => {
        const key = pick(Object.keys(engine.SETTINGS));
        return `set ${key} ${value(key)}`;
    },
    () => `account add ${pick(NAMES)} ${pick(['admin', 'standard'])} ${pick(PASSWORDS)}`,
    () => `account ${pick(['delete', 'disable', 'enable'])} ${pick(NAMES)}`,
    () => `account type ${pick(NAMES)} ${pick(['admin', 'standard'])}`,
    () => `account password ${pick(NAMES)} ${pick(PASSWORDS)}`,
    () => `group ${pick(['add', 'delete'])} ${pick(GROUPS)}`,
    () => `member ${pick(['add', 'remove'])} ${pick(NAMES)} ${pick(GROUPS)}`,
    () => `policy ${pick(Object.keys(engine.POLICIES))} ${pick(['on', 'off', '0', '5', '8', '15', '60', '999'])}`,
    () => `driver ${pick(engine.DRIVER_ACTIONS)} ${pick(DEVICES)}`,
    () => 'update',
    () => `upgrade ${pick(OS)}`,
    () => `image create ${pick(['before', 'after'])} ${pick(['d1', 'd2'])} ${pick(LABELS)}`,
    () => `image restore ${pick(['before', 'after'])}`,
    () => `backup ${pick(LABELS)} ${pick(LABELS)}`,
    () => `bootdefault ${pick(LABELS)}`,
])();

const argument = (kind) => {
    if (Array.isArray(kind)) {
        return pick(kind);
    }
    return {
        num: () => pick(['0', '1', '2', '3', '8', '50', '100']),
        os: () => pick(OS),
        disk: () => pick(['d1', 'd2']),
        label: () => pick(LABELS),
        word: () => pick([...NAMES, ...GROUPS, ...DEVICES, 'sr', 'belgrade', 'private', 'on', 'before', 'D:', '/home']),
    }[kind]();
};
const assertion = () => {
    const type = pick(Object.keys(engine.CHECKS));
    return [type, ...engine.CHECKS[type][0].map(argument)].join(' ');
};

const record = (scene, commands, checks) => {
    const machine = engine.prepare(scene);
    const refused = commands.map((line) => engine.apply(machine, line));
    const {results} = engine.check({scene, spec: {checks}}, commands);
    return {scene, commands, checks, expected: {refused, state: machine, results}};
};

const cases = [];
// The ready exercises with their solutions, then random sessions, half of them continuing from an installed system.
Object.entries(SOLUTIONS).forEach(([id, commands]) => {
    const config = presetById(id);
    cases.push(record(config.scene, commands, config.spec.checks));
});
// Refusals that random sessions rarely reach.
cases.push(record({computer: 'old'}, ['fw bootfirst usb', 'boot usb osw_11', 'create d1 100 ntfs win', 'install win'], []));
cases.push(record({computer: 'laptop'}, ['fw mode legacy', 'fw bootfirst usb', 'boot usb osl_24',
    'create d1 50 ext4 linux', 'install linux', 'fw update'], []));
cases.push(record({computer: 'netbook'}, ['fw bootfirst usb', 'boot usb osl_light', 'create d1 6 ext4 tiny', 'install tiny',
    'create d1 8 ext4 more', 'install more', 'upgrade osl_24'], []));
const computers = Object.keys(engine.COMPUTERS);
for (let i = 0; i < 160; i++) {
    const base = pick(Object.keys(SOLUTIONS));
    const scene = i % 2 ? presetById(base).scene : {computer: pick(computers)};
    const head = i % 4 === 1 ? SOLUTIONS[base] : [];
    const commands = [...head, ...Array.from({length: 20 + random(60)}, command)];
    cases.push(record(scene, commands, Array.from({length: 12}, assertion)));
}

const qtype = new URL('../../../moodle-qtype_archlab/', import.meta.url);
const vectors = `${JSON.stringify(cases)}\n`;
writeFileSync(new URL('install-vectors.json', import.meta.url), vectors);
writeFileSync(new URL('tests/fixtures/install-vectors.json', qtype), vectors);
const names = Object.keys(engine.COMPUTERS);
writeFileSync(new URL('data/install.json', qtype), `${JSON.stringify({
    computers: Object.fromEntries(names.map((name) => [name, engine.initial(name)])),
    devices: Object.fromEntries(names.map((name) => [name, engine.COMPUTERS[name].devices])),
    systems: engine.SYSTEMS, systemFs: engine.SYSTEM_FS, settings: engine.SETTINGS, policies: engine.POLICIES,
    latestLevel: engine.LATEST_LEVEL, latestFirmware: engine.LATEST_FIRMWARE, mbrLimit: engine.MBR_LIMIT,
    mbrParts: engine.MBR_PARTS, gptParts: engine.GPT_PARTS, maxAccounts: engine.MAX_ACCOUNTS, maxGroups: engine.MAX_GROUPS,
    maxImages: engine.MAX_IMAGES,
})}\n`);
const done = cases.reduce((sum, c) => sum + c.expected.refused.filter((r) => r === null).length, 0);
const reasons = new Set(cases.flatMap((c) => c.expected.refused));
process.stdout.write(`${cases.length} cases, ${done} commands done, reasons: ${[...reasons].sort().join(' ')}\n`);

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
 * Writes the cases both the JavaScript and the PHP engines of the BIOS and faults are tested with, and the data file
 * the PHP side reads. Run: node tests/fixtures/make-diag-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import * as bios from '../../amd/src/engine/bios-lazy.js';
import * as faults from '../../amd/src/engine/faults-lazy.js';

// Xorshift32: the same cases on every run.
let state = 2027;
const random = (limit) => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % limit;
};
const pick = (list) => list[random(list.length)];
const flip = () => random(2) === 1;

const shuffled = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = random(i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
};

const dates = ['2026-01-01', '2026-02-29', '2024-02-29', '2026-13-01', '2026-04-31', '1979-12-31', '2099-12-31', '2026-9-1'];
const times = ['00:00', '23:59', '24:00', '12:60', '8:30', '14:30'];

const randomSettings = () => ({
    date: pick(['2026-01-01', '2024-02-29', '2026-09-01']),
    time: pick(['00:00', '23:59', '14:30', '08:00']),
    boot: shuffled(bios.DEVICES),
    virtualization: flip(),
    xmp: flip(),
    secureBoot: flip(),
    password: flip(),
    fan: pick(bios.FANS),
    overclock: pick(bios.OVERCLOCKS),
});

const randomMachine = () => ({
    virt: flip(), xmp: flip(), overclock: flip(),
    bootable: bios.DEVICES.filter(() => flip()),
    unsigned: bios.DEVICES.filter(() => random(3) === 0),
});

const biosCases = [];
for (let i = 0; i < 300; i++) {
    const settings = randomSettings();
    const machine = randomMachine();
    if (random(3)) {
        machine.virt = true;
        machine.xmp = true;
        machine.overclock = true;
    }
    const spec = {};
    if (flip()) {
        spec.set = {};
        bios.REQUIRABLE.filter(() => random(3) === 0).forEach((key) => {
            spec.set[key] = random(4) ? settings[key] : randomSettings()[key];
        });
    }
    if (flip()) {
        spec.bootFirst = random(4) ? settings.boot[0] : pick(bios.DEVICES);
    }
    if (flip()) {
        const there = bios.start(settings, bios.machineOf(machine)).device;
        spec.bootsFrom = there && random(4) ? there : pick(bios.DEVICES);
    }
    if (flip()) {
        spec.stable = true;
    }
    const config = {scene: {tool: 'setup', machine}, spec};
    let text = bios.serialize(settings);
    // Some answers are damaged: a bad value, a missing key, not JSON at all.
    const damage = random(10);
    if (damage === 0) {
        text = text.replace('"fan":"normal"', '"fan":"turbo"').replace('"overclock":', '"overclock":1');
    } else if (damage === 1) {
        text = text.replace('"time":', '"clock":');
    } else if (damage === 2) {
        text = `${text}x`;
    } else if (damage === 3) {
        text = JSON.stringify({...settings, date: pick(dates)});
    }
    const parsed = bios.parse(text);
    biosCases.push({
        text,
        machine: bios.machineOf(machine),
        parsed: parsed ? bios.serialize(parsed) : null,
        config,
        start: parsed ? bios.start(parsed, bios.machineOf(machine)) : null,
        refusals: parsed ? bios.refusals(parsed, bios.machineOf(machine)) : null,
        result: bios.check(config, parsed),
    });
}

const goodActions = [...faults.TOOLS, ...faults.PARTS.map((part) => `swap:${part}`)];
const actionsPool = [...goodActions, ...goodActions, ...goodActions, ...goodActions, 'swap:moon', 'smell', 'swap:'];
const faultCases = [];
for (let i = 0; i < 300; i++) {
    const fault = pick(Object.keys(faults.FAULTS));
    const actions = [];
    for (let n = random(7); n > 0; n--) {
        actions.push(pick(actionsPool));
    }
    const diagnosis = random(6) === 0 ? '' : (random(4) === 0 ? pick(faults.PARTS) : faults.FAULTS[fault].part);
    const text = random(25) === 0 ? 'not json' : faults.serialize(actions, diagnosis);
    const parsed = faults.parse(text);
    const config = {scene: {tool: 'diagnose', fault}, spec: flip() ? {maxSteps: 1 + random(8)} : {}};
    faultCases.push({
        fault, text, config,
        parsed: parsed ? faults.serialize(parsed.actions, parsed.diagnosis) : null,
        acts: parsed ? parsed.actions.map((action) => faults.act(fault, action)) : null,
        result: faults.check(config, parsed),
    });
}

const qtype = new URL('../../../moodle-qtype_archlab/', import.meta.url);
const vectors = `${JSON.stringify({bios: biosCases, faults: faultCases}, null, 1)}\n`;
writeFileSync(new URL('diag-vectors.json', import.meta.url), vectors);
writeFileSync(new URL('tests/fixtures/diag-vectors.json', qtype), vectors);
writeFileSync(new URL('data/diag.json', qtype), `${JSON.stringify({
    faults: faults.FAULTS, parts: faults.PARTS, tools: faults.TOOLS, rails: faults.RAILS, healthy: faults.HEALTHY,
    swapCost: faults.SWAP_COST, maxActions: faults.MAX_ACTIONS,
    bios: {
        devices: bios.DEVICES, fans: bios.FANS, overclocks: bios.OVERCLOCKS, keys: bios.KEYS, defaults: bios.DEFAULTS,
        cooling: bios.COOLING, xmpHeat: bios.XMP_HEAT, unstableAbove: bios.UNSTABLE_ABOVE, noStartAbove: bios.NO_START_ABOVE,
    },
}, null, 1)}\n`);
process.stdout.write(`${biosCases.length} bios cases, ${faultCases.length} fault cases\n`);

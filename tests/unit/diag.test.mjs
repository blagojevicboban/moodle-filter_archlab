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
 * Tests of the BIOS and faults engines.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as bios from '../../amd/src/engine/bios-lazy.js';
import * as faults from '../../amd/src/engine/faults-lazy.js';
import {PRESETS, presetById} from '../../amd/src/presets-lazy.js';
import {validate} from '../../amd/src/schema-lazy.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/diag-vectors.json', import.meta.url)));

test('every BIOS vector', () => {
    vectors.bios.forEach(({text, machine, parsed, config, start, refusals, result}, i) => {
        const settings = bios.parse(text);
        assert.equal(settings ? bios.serialize(settings) : null, parsed, `case ${i}`);
        assert.deepEqual(bios.machineOf(config.scene.machine), machine, `case ${i}`);
        assert.deepEqual(settings ? bios.start(settings, machine) : null, start, `case ${i}`);
        assert.deepEqual(settings ? bios.refusals(settings, machine) : null, refusals, `case ${i}`);
        assert.deepEqual(bios.check(config, settings), result, `case ${i}`);
    });
});

test('every fault vector', () => {
    vectors.faults.forEach(({fault, text, config, parsed, acts, result}, i) => {
        const answer = faults.parse(text);
        assert.equal(answer ? faults.serialize(answer.actions, answer.diagnosis) : null, parsed, `case ${i}`);
        assert.deepEqual(answer ? answer.actions.map((action) => faults.act(fault, action)) : null, acts, `case ${i}`);
        assert.deepEqual(faults.check(config, answer), result, `case ${i}`);
    });
});

test('dates and times', () => {
    assert.ok(bios.validDate('2024-02-29'));
    assert.ok(!bios.validDate('2026-02-29'));
    assert.ok(!bios.validDate('2026-04-31'));
    assert.ok(!bios.validDate('2026-9-1'));
    assert.ok(bios.validTime('23:59'));
    assert.ok(!bios.validTime('24:00'));
    assert.ok(!bios.validTime('8:30'));
});

test('what the machine does at the start', () => {
    const machine = bios.machineOf({bootable: ['disk', 'usb'], unsigned: ['usb']});
    const settings = bios.withDefaults({boot: ['usb', 'disk', 'optical', 'network']});
    assert.deepEqual([bios.start(settings, machine).device, bios.start(settings, machine).reason], ['usb', 'ok']);
    settings.secureBoot = true;
    const guarded = bios.start(settings, machine);
    assert.deepEqual([guarded.device, guarded.blocked], ['disk', ['usb']]);
    const only = bios.machineOf({bootable: ['usb'], unsigned: ['usb']});
    assert.equal(bios.start(settings, only).reason, 'blocked');
    assert.equal(bios.start(settings, bios.machineOf({bootable: []})).reason, 'nodevice');
});

test('overclocking: stable, unstable and no start', () => {
    const machine = bios.machineOf({});
    const at = (overclock, fan, xmp = false) => bios.start({...bios.DEFAULTS, overclock, fan, xmp}, machine).state;
    assert.equal(at(15, 'normal'), 'stable');
    assert.equal(at(20, 'normal'), 'unstable');
    assert.equal(at(25, 'normal'), 'unstable');
    assert.equal(at(30, 'normal'), 'nostart');
    assert.equal(at(20, 'performance'), 'stable');
    assert.equal(at(15, 'silent', true), 'unstable');
    assert.equal(at(20, 'silent', true), 'nostart');
    assert.equal(at(10, 'silent', true), 'unstable');
});

test('what a machine refuses', () => {
    const machine = bios.machineOf({virt: false, xmp: false, overclock: false});
    const settings = {...bios.DEFAULTS, virtualization: true, xmp: true, overclock: 5};
    assert.deepEqual(bios.refusals(settings, machine), ['novirt', 'noxmp', 'nooverclock']);
    assert.equal(bios.check({scene: {machine: {virt: false}}, spec: {set: {virtualization: true}}}, {...bios.DEFAULTS, virtualization: true}).right, 0);
});

test('a scenario is marked by what it requires', () => {
    const config = presetById('bios-install-usb');
    const settings = bios.withDefaults({...config.scene.settings, boot: ['usb', 'disk', 'optical', 'network'], secureBoot: true});
    assert.deepEqual(bios.check(config, settings), {right: 1, total: 2, results: {bootFirst: true, bootsFrom: false}});
    settings.secureBoot = false;
    assert.equal(bios.check(config, settings).right, 2);
});

test('the settings of an answer', () => {
    assert.equal(bios.parse('{}'), null);
    assert.equal(bios.parse(bios.serialize({...bios.DEFAULTS, overclock: 7})), null);
    assert.equal(bios.parse(bios.serialize({...bios.DEFAULTS, boot: ['disk', 'disk', 'usb', 'network']})), null);
    assert.deepEqual(bios.parse(bios.serialize(bios.DEFAULTS)), bios.DEFAULTS);
});

test('every fault shows in some measurement', () => {
    const healthy = {beep: {beep: faults.HEALTHY.beep, post: faults.HEALTHY.post}, rails: faults.HEALTHY.rails,
        smart: faults.HEALTHY.smart, temps: faults.HEALTHY.temps};
    Object.entries(faults.FAULTS).forEach(([name, fault]) => {
        assert.ok(faults.PARTS.includes(fault.part), name);
        const shown = faults.TOOLS.filter((tool) => JSON.stringify(faults.measure(name, tool)) !== JSON.stringify(healthy[tool]));
        assert.ok(shown.length >= 1 || name === 'x', name);
        assert.deepEqual(faults.act(name, `swap:${fault.part}`), {fixed: true}, name);
        assert.deepEqual(faults.act(name, 'swap:board'), {fixed: false}, name);
    });
});

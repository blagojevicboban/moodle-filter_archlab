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
 * Tests of the assembly engine.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {check, refusal, replay, remove, parse, serialize, checkPorts} from '../../amd/src/engine/build-lazy.js';
import {PARTS, SLOTS, STAGES, SUPPLIES, socketKind} from '../../amd/src/engine/parts-lazy.js';
import {presetById} from '../../amd/src/presets-lazy.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/build-vectors.json', import.meta.url)));
const office = presetById('build-office');
const GOOD = 'standoffs@standoffs,board_atx_s1_d5@board,cpu_s1_6c@cpu,paste@paste,cooler_s1_tower@cooler,'
    + 'ram_d5_16@a2,ram_d5_16@b2,ssd_m2_512@m2a,psu_550@psu,cable_atx24@atx24,cable_cpu8@cpu8,cable_front@front';

test('every vector', () => {
    vectors.forEach(({name, config, build, refused, result}) => {
        const entries = parse(build);
        assert.deepEqual(check(config, entries), result, name);
        assert.equal(serialize(replay(config, entries)), build, name);
        refused.forEach(({after, entry, reason}) => {
            assert.equal(refusal(config, entries.slice(0, after), parse(entry)[0]), reason, `${name}: ${entry}`);
        });
    });
});

test('the catalogue is consistent', () => {
    Object.entries(PARTS).forEach(([id, part]) => assert.ok(SLOTS[part.type], id));
    [...Object.values(SLOTS), ...Object.values(SUPPLIES)].flat()
        .forEach((slot) => assert.equal(STAGES.filter((stage) => stage.includes(slot)).length, 1, slot));
});

test('a right office computer, and what is wrong with other ones', () => {
    const good = check(office, parse(GOOD));
    assert.deepEqual([good.missing, good.problems, good.price, good.right, good.total], [[], [], 71000, 15, 15]);
    assert.equal(check(office, []).right, 0);
    const oneChannel = check(office, parse(GOOD.replace('ram_d5_16@a2', 'ram_d5_16@a1')));
    assert.deepEqual([oneChannel.problems, oneChannel.right], [['channels'], 14]);
    const dear = check(office, parse(GOOD.replace('psu_550@psu', 'gpu_pcie_8g@pcie16,psu_550@psu,cable_pcie8@gpupower1')));
    assert.deepEqual(dear.problems, ['budget']);
});

test('what cannot be done says why', () => {
    const build = parse('standoffs@standoffs,board_atx_s1_d5@board');
    const why = (entry) => refusal(office, build, parse(entry)[0]);
    assert.equal(why('cpu_s1_6c@cpu@2'), 'notch');
    assert.equal(why('cpu_s1_12c@cpu'), 'stock');
    assert.equal(why('cooler_s1_tower@cooler'), 'nocpu');
    assert.equal(why('ram_d5_16@pcie16'), 'place');
    assert.equal(why('cable_atx24@atx24'), 'nopsu');
    assert.equal(why('standoffs@standoffs'), 'taken');
    assert.equal(refusal(office, [], parse('board_atx_s1_d5@board')[0]), 'nostandoffs');
    const free = {...office, constraints: {mode: 'free', stepOrder: true}};
    assert.equal(refusal(free, [], parse('board_atx_s1_d5@board')[0]), null);
});

test('taking a part out takes what hangs on it', () => {
    const rest = remove(office, parse(GOOD), 1);
    assert.equal(serialize(rest), 'standoffs@standoffs,psu_550@psu');
});

test('cabling', () => {
    const devices = ['keyboard', 'mouse', 'speakers', 'microphone'];
    assert.deepEqual(checkPorts(devices, {keyboard: 'usb_a1', mouse: 'usb_a2', speakers: 'audio_out',
        microphone: 'audio_out'}), {right: 3, total: 4, wrong: ['microphone']});
    assert.equal(checkPorts(devices, {keyboard: 'usb_a1', mouse: 'usb_a1'}).right, 1);
});

test('the network socket ends in a digit and is still the network socket', () => {
    assert.equal(checkPorts(['network'], {network: 'rj45'}).right, 1);
    assert.equal(socketKind('rj45'), 'rj45');
    assert.equal(socketKind('usb_a3'), 'usb_a');
});

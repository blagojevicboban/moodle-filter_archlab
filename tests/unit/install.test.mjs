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
 * Tests of the installation engine and its ready exercises.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHECKS, apply, check, initial, parse, parseCheck, prepare, run} from '../../amd/src/engine/install-lazy.js';
import {presetById} from '../../amd/src/presets-lazy.js';
import {SOLUTIONS} from '../fixtures/install-solutions.mjs';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/install-vectors.json', import.meta.url)));

test('every vector', () => {
    vectors.forEach(({scene, commands, checks, expected}, index) => {
        const state = prepare(scene);
        const refused = commands.map((line) => apply(state, line));
        const {results} = check({scene, spec: {checks}}, commands);
        assert.deepEqual(JSON.parse(JSON.stringify({refused, state, results})), expected, `case ${index}`);
    });
});

test('every ready exercise is not done at the start and is done by its solution', () => {
    Object.entries(SOLUTIONS).forEach(([id, commands]) => {
        const config = presetById(id);
        assert.ok(check(config, []).right < config.spec.checks.length, id);
        const state = prepare(config.scene);
        commands.forEach((line) => assert.equal(apply(state, line), null, `${id}: ${line}`));
        assert.deepEqual(check(config, commands).results.map((ok, i) => (ok ? '' : config.spec.checks[i])).filter(Boolean), [], id);
    });
});

test('there are at least forty kinds of assertion', () => {
    assert.ok(Object.keys(CHECKS).length >= 40);
    assert.equal(parseCheck('installed osw_12'), null);
    assert.equal(parseCheck('constructor'), null);
    assert.equal(parseCheck('partcount d1 x'), null);
    assert.deepEqual(parseCheck('  swap  2 '), {type: 'swap', args: ['2']});
});

test('the second system written over the first one takes it out of the menu', () => {
    const state = run(initial('new'), ['fw bootfirst usb', 'boot usb osl_24', 'table d1 gpt', 'create d1 1 esp efi',
        'create d1 100 ext4 linux', 'install linux', 'fw bootfirst usb', 'boot usb osw_11', 'create d1 100 ntfs win',
        'install win']);
    assert.deepEqual(state.boot, {manager: 'osw', entries: ['win'], 'default': 'win'});
    assert.equal(apply(state, 'start linux'), 'noboot');
    run(state, ['fw bootfirst usb', 'boot usb osl_24', 'repair']);
    assert.deepEqual(state.boot.entries, ['linux', 'win']);
});

test('refusals say why and change nothing', () => {
    const state = initial('office');
    assert.equal(apply(state, 'table d1 gpt'), 'notrunning');
    assert.equal(apply(state, 'boot usb osw_11'), 'bootorder');
    apply(state, 'boot disk');
    const before = JSON.stringify(state);
    assert.equal(apply(state, 'format system ntfs'), 'inuse');
    assert.equal(apply(state, 'delete nothing'), 'nopart');
    assert.equal(apply(state, 'shrink data 60'), 'toofull');
    assert.equal(apply(state, 'extend system 450'), 'nospace');
    assert.equal(apply(state, 'create d1 10 ntfs more'), 'nospace');
    assert.equal(apply(state, 'rm -rf'), 'syntax');
    assert.equal(apply(state, 'constructor x'), 'syntax');
    assert.equal(JSON.stringify(state), before);
    assert.deepEqual(parse('a b; c\r\n\nd'), ['a b', 'c', 'd']);
});

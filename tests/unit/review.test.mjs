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
 * The exercises of finding what is wrong start wrong and can be put right; the verdicts of the class view.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import REVIEW from '../../amd/src/presets_review-lazy.js';
import {validate} from '../../amd/src/schema-lazy.js';
import {check as checkBuild, parse as parseBuild, replay, serialize} from '../../amd/src/engine/build-lazy.js';
import {check as checkInstall, prepare, run} from '../../amd/src/engine/install-lazy.js';
import {check as checkSettings, parse as parseSettings, serialize as saveSettings, withDefaults}
    from '../../amd/src/engine/bios-lazy.js';
import {fieldsOf, outcomeOf, statusOf} from '../../amd/src/workinfo-lazy.js';

const preset = (id) => REVIEW.find((p) => p.preset === id);
const start = (config) => serialize(replay(config, parseBuild(config.scene.setup.join(','))));

test('every exercise is a valid scenario', () => {
    REVIEW.forEach((config) => assert.deepEqual(validate(config).errors, [], config.preset));
});

test('every part given at the start goes in', () => {
    REVIEW.filter((c) => c.scene.setup && c.module === 'build').forEach((config) => {
        const given = parseBuild(config.scene.setup.join(','));
        assert.equal(replay(config, given).length, given.length, config.preset);
    });
});

const repaired = {
    'build-fix-budget': (text) => text.split(',').filter((e) => !/gpu|pcie8/.test(e)).join(','),
    'build-fix-faults': (text) => `${text.replace('ram_d5_16@a1', 'ram_d5_16@b2')},cable_sata_data@data_bay35,`
        + 'cable_sata_power@power_bay35',
};

test('the computers to repair are wrong at first and right once repaired', () => {
    Object.entries(repaired).forEach(([id, fix]) => {
        const config = preset(id);
        const before = start(config);
        assert.equal(statusOf(config, {answer: before}), 'bad', id);
        const after = checkBuild(config, parseBuild(fix(before)));
        assert.deepEqual([...after.missing, ...after.problems], [], id);
        assert.equal(statusOf(config, {answer: fix(before)}), 'ok', id);
    });
});

test('the systems to repair are wrong at first and right once repaired', () => {
    const solutions = {
        'install-fix-group': ['boot disk', 'account enable ana', 'member add ana teachers'],
        'install-fix-disk': ['boot disk', 'delete copy', 'create d2 500 ntfs copy', 'mount copy E:'],
    };
    Object.entries(solutions).forEach(([id, commands]) => {
        const config = preset(id);
        // Every command of the start is carried out.
        const fresh = run(prepare({computer: config.scene.computer}), config.scene.setup);
        assert.ok(fresh);
        assert.notEqual(checkInstall(config, []).right, checkInstall(config, []).total, id);
        const after = checkInstall(config, commands);
        assert.equal(after.right, after.total, id);
        assert.equal(statusOf(config, {answer: commands.join(';')}), 'ok', id);
    });
});

test('the boot order to repair starts from USB and is refused, then from the disk', () => {
    const config = preset('bios-fix-boot');
    const settings = withDefaults(config.scene.settings);
    const before = checkSettings(config, parseSettings(saveSettings(settings)));
    assert.notEqual(before.right, before.total);
    const fixed = saveSettings({...settings, secureBoot: true, boot: ['disk', 'usb', 'optical', 'network']});
    assert.equal(statusOf(config, {answer: fixed}), 'ok');
});

test('a state without goals or without work has no verdict', () => {
    assert.equal(outcomeOf({module: 'numbers', scene: {}}, {value: '1'}), null);
    assert.equal(statusOf(preset('install-fix-group'), {answer: ''}), '');
});

test('the fields of a card name what changed', () => {
    const fields = fieldsOf({answer: 'a;b', note: ''}, {answer: '', note: ''}, (name) => name.toUpperCase());
    assert.deepEqual(fields, [{label: 'ANSWER', value: 'a\nb', changed: true}, {label: 'NOTE', value: '', changed: false}]);
});

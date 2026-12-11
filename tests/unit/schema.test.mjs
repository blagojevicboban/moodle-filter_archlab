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
 * Tests of the archlab-v1 format, the presets and the read-only view.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseConfig, validate, MODULES} from '../../amd/src/schema.js';
import {PRESETS, presetById, presetStringKey} from '../../amd/src/presets.js';
import {sections, formatMinor, countParts, MODULE_RELEASE} from '../../amd/src/describe.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/schema-vectors.json', import.meta.url)));
const lang = (code) => readFileSync(new URL(`../../lang/${code}/filter_archlab.php`, import.meta.url), 'utf8');
const keys = (code) => [...lang(code).matchAll(/^\$string\['([^']+)'\]/gm)].map((m) => m[1]);

test('every vector', () => {
    vectors.forEach(({name, raw, errors}) => {
        const result = parseConfig(raw);
        assert.deepEqual(result.errors, errors, name);
        assert.equal(result.config === null, errors.length > 0, name);
    });
});

test('presets are valid and have a name in every language', () => {
    PRESETS.forEach((preset) => {
        assert.deepEqual(validate(preset).errors, [], preset.preset);
        assert.ok(keys('en').includes(presetStringKey(preset.preset)));
    });
    presetById('build-office').scene.stock.length = 0;
    assert.equal(presetById('build-office').scene.stock.length, 8, 'a preset is copied');
    assert.equal(presetById('nothing'), null);
});

test('the three languages have the same strings, and all that the view needs', () => {
    assert.deepEqual(keys('sr_lt'), keys('en'));
    assert.deepEqual(keys('sr_cr'), keys('en'));
    const needed = MODULES.map((m) => `module_${m}`);
    sections(presetById('build-office'), '.').forEach((section) => {
        needed.push(section.heading, ...section.rows.flatMap((row) => [row.label, row.key].filter(Boolean)));
    });
    needed.forEach((key) => assert.ok(keys('en').includes(key), key));
    assert.deepEqual([...Object.keys(MODULE_RELEASE), 'numbers', 'cpu'].sort(), [...MODULES].sort());
});

test('the read-only view of the office computer', () => {
    assert.equal(formatMinor(90005, ','), '900,05');
    assert.deepEqual(countParts(['a', 'b', 'a']), ['a × 2', 'b']);
    const [parts, requirements, rules] = sections(presetById('build-office'), '.');
    assert.equal(parts.rows[0].text, 'atx_mid');
    assert.match(parts.rows[1].text, /ram_d5_16 × 2/);
    assert.equal(requirements.rows[1].text, '900.00');
    assert.deepEqual(rules.rows.map((row) => row.key), ['mode_guided', 'yes']);
    assert.deepEqual(sections({module: 'numbers'}, '.'), []);
});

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
 * Tests of the number engine and of the view of the tools.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as numbers from '../../amd/src/engine/numbers-lazy.js';
import {view, matches, TOOLS, DEFAULTS} from '../../amd/src/modules/numbers_model-lazy.js';
import {PRESETS} from '../../amd/src/presets-lazy.js';
import {NUMBER_TOOLS} from '../../amd/src/schema-lazy.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/convert-vectors.json', import.meta.url)));
const strings = readFileSync(new URL('../../lang/en/filter_archlab.php', import.meta.url), 'utf8');

test('every convert vector', () => {
    vectors.forEach(({config, response, right, total}) => {
        assert.deepEqual(numbers.checkConvert(config, response), {right, total}, JSON.stringify({config, response}));
    });
});

test('definitions that cannot be solved say why', () => {
    assert.deepEqual(numbers.solveConvert({mode: 'x'}).errors, ['mode']);
    assert.deepEqual(numbers.solveConvert({mode: 'add', value: '1', value2: '', from: 5, to: 2, width: 1}).errors,
        ['from', 'width']);
    assert.deepEqual(numbers.solveConvert({mode: 'add', value: '1', value2: '256', from: 10, to: 2, width: 8}).errors,
        ['value2']);
});

test('UTF-8 is the same as the platform encoder', () => {
    const text = 'A ž ћ € 😀 \u007f\u0080\u07ff\u0800\uffff';
    const bytes = numbers.encodeText(text).flatMap((c) => c.bytes);
    assert.deepEqual(bytes, [...new TextEncoder().encode(text)]);
});

test('units are exact', () => {
    assert.deepEqual(numbers.convertUnits(500, 'GB', 'GiB'),
        {bytes: '500000000000', whole: '465', decimals: '661287', exact: false});
    assert.deepEqual(numbers.convertUnits(2, 'KiB', 'B'), {bytes: '2048', whole: '2048', decimals: '', exact: true});
    assert.equal(numbers.convertUnits(4294967295, 'GiB', 'B').whole, '4611686017353646080');
});

test('steps of the tools', () => {
    assert.deepEqual(numbers.divisionSteps(13, 2).map((s) => s.digit).reverse().join(''), '1101');
    assert.equal(numbers.placeSteps('B6', 16).reduce((sum, p) => sum + p.product, 0), 182);
    assert.equal(numbers.twosComplement(-45, 8).bits, '11010011');
    assert.equal(numbers.addSteps(127, 1, 8, false).carries, '11111110');
    assert.equal(numbers.addSteps(0, 1, 4, true).carries, '1110');
});

test('every tool has a view, all of whose strings exist', () => {
    const has = (key) => assert.ok(strings.includes(`$string['${key}']`), key);
    assert.deepEqual(Object.keys(DEFAULTS), TOOLS);
    TOOLS.forEach((tool) => assert.deepEqual(Object.keys(DEFAULTS[tool]), NUMBER_TOOLS[tool]));
    const inputs = PRESETS.filter((p) => p.module === 'numbers').map((p) => p.scene)
        .concat(TOOLS.map((tool) => ({tool})), [{tool: 'bitwise', op: 'not'}, {tool: 'bitwise', op: 'shl', b: '3'},
            {tool: 'add', op: 'sub'}, {tool: 'convert', value: 'FF', from: 16, to: 8}]);
    inputs.forEach(({tool, ...params}) => {
        const model = view(tool, params);
        assert.equal(model.error, undefined, tool);
        has(`tool_${tool}`);
        model.tables.forEach((t) => {
            has(t.title);
            t.headers.forEach(has);
            t.rows.forEach((row) => {
                assert.equal(row.length, t.headers.length);
                row.forEach((cell) => {
                    if (cell.key) {
                        has(cell.key);
                    }
                    if (cell.answer) {
                        assert.ok(matches(cell, cell.text), `${tool} ${cell.text}`);
                    }
                });
            });
        });
        model.results.forEach((r) => has(r.label));
    });
});

test('wrong inputs and wrong answers', () => {
    assert.equal(view('convert', {value: '12', from: 2}).error, 'error_number');
    assert.equal(view('twos', {value: '200'}).error, 'error_range');
    assert.equal(view('add', {a: '111111111'}).error, 'error_operand');
    assert.equal(view('bitwise', {op: 'shl', b: 'x'}).error, 'error_operand');
    assert.ok(matches({text: '45', base: 10}, '045'));
    assert.ok(matches({text: '-45', base: 10}, '- 45'));
    assert.ok(matches({text: '0101', base: 2}, '01 01'));
    assert.ok(!matches({text: '0101', base: 2}, '101'));
    assert.ok(!matches({text: '45', base: 10}, ''));
});

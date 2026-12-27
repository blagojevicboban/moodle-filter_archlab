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
 * Tests of the u32 arithmetic.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as u32 from '../../amd/src/engine/u32-lazy.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/u32-vectors.json', import.meta.url)));

test('every vector', () => {
    assert.ok(vectors.length > 1000);
    vectors.forEach(({op, args, expect}) => {
        assert.deepEqual(u32[op](...args), expect, `${op}(${args.join(', ')})`);
    });
});

test('overflow, sign and shifts by example', () => {
    assert.equal(u32.add(4294967295, 1), 0);
    assert.equal(u32.mul(65536, 65536), 0);
    assert.equal(u32.toSigned(200, 8), -56);
    assert.equal(u32.sar(128, 1, 8), 192);
    assert.deepEqual(u32.addFlags(127, 1, 8), {result: 128, carry: 0, overflow: 1, zero: 0, negative: 1});
    assert.deepEqual(u32.subFlags(0, 1, 8), {result: 255, carry: 1, overflow: 0, zero: 0, negative: 1});
});

test('wrong arguments are refused', () => {
    assert.throws(() => u32.div(1, 0), /division_by_zero/);
    assert.throws(() => u32.rem(1, 4294967296), /division_by_zero/);
    assert.throws(() => u32.add(1.5, 1), /not_integer/);
    assert.throws(() => u32.truncate(1, 0), /width/);
    assert.throws(() => u32.truncate(1, 33), /width/);
    assert.throws(() => u32.shl(1, -1), /shift/);
});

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
 * Writes convert-vectors.json: definitions of `convert` questions, responses and the parts that must be graded right.
 * The expected values are written by hand, not computed by the engine under test.
 *
 * Run: node tests/fixtures/make-convert-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';

const cases = [];
const add = (config, answers, right, extra = {}) => answers.forEach((answer) => cases.push(
    {config, response: {answer, ...extra}, right, total: config.flags && ['add', 'sub'].includes(config.mode) ? 3 : 1}));

const decbin = {mode: 'base', value: '45', from: 10, to: 2};
add(decbin, ['101101', '00101101', '0b10 1101', ' 10_1101 '], 1);
add(decbin, ['101100', '45', '0x101101', '', '-101101', '1011012', null], 0);
add({mode: 'base', value: 'FF', from: 16, to: 10}, ['255', '0255'], 1);
add({mode: 'base', value: 'FF', from: 16, to: 10}, ['FF', '-255', '2 5 6'], 0);
add({mode: 'base', value: '4294967295', from: 10, to: 16}, ['FFFFFFFF', 'ffffffff', '0xFFFFFFFF'], 1);
add({mode: 'base', value: '4294967295', from: 10, to: 16}, ['100000000', '0'.repeat(101)], 0);
add({mode: 'base', value: '0B1', from: 16, to: 8}, ['261', '0o261'], 1);
add({mode: 'base', value: '4294967296', from: 10, to: 2}, ['1'], 0);

const twos = {mode: 'twos', value: '-45', to: 2, width: 8};
add(twos, ['11010011', '1101 0011'], 1);
add(twos, ['011010011', '1010011', '-101101', '00101101'], 0);
add({...twos, value: '45'}, ['00101101'], 1);
add({...twos, value: '45'}, ['101101'], 0);
add({...twos, to: 16}, ['D3', '0xd3'], 1);
add({...twos, to: 16}, ['0D3', '3'], 0);
add({...twos, value: '-128'}, ['10000000'], 1);
add({...twos, value: '128'}, ['10000000'], 0);
add({mode: 'twos', value: '-1', to: 16, width: 32}, ['FFFFFFFF'], 1);

const signed = {mode: 'signed', value: '11010011', from: 2, width: 8};
add(signed, ['-45', ' - 45 '], 1);
add(signed, ['211', '45', '-0x2D'], 0);
add({mode: 'signed', value: '80', from: 16, width: 8}, ['-128'], 1);
add({mode: 'signed', value: '0', from: 2, width: 8}, ['0', '-0'], 1);
add({mode: 'signed', value: '111111111', from: 2, width: 8}, ['-1'], 0);

const sum = {mode: 'add', value: '01111111', value2: '00000001', from: 2, to: 2, width: 8, flags: true};
add(sum, ['10000000'], 3, {carry: '0', overflow: '1'});
add(sum, ['10000000'], 1, {carry: '1', overflow: '0'});
add(sum, ['10000001'], 2, {carry: '0', overflow: '1'});
add(sum, ['10000000'], 1);
add({...sum, flags: false}, ['10000000'], 1);
add({mode: 'add', value: '200', value2: '100', from: 10, to: 10, width: 8, flags: true}, ['44'], 3, {carry: '1', overflow: '0'});
add({mode: 'sub', value: '0', value2: '1', from: 10, to: 16, width: 16, flags: true}, ['FFFF'], 3, {carry: '1', overflow: '0'});
add({...sum, value2: '100000000'}, ['10000000'], 0, {carry: '0', overflow: '1'});

add({mode: 'roman', value: '1'}, ['1'], 0);
add({mode: 'base', value: '1', from: 3, to: 2}, ['1'], 0);
add({mode: 'twos', value: '1', to: 10, width: 8}, ['1'], 0);
add({mode: 'twos', value: '1', to: 2, width: 33}, ['1'], 0);

writeFileSync(new URL('convert-vectors.json', import.meta.url), `[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
process.stdout.write(`${cases.length} cases\n`);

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
 * Writes schema-vectors.json: serialized scenarios and the error codes both validators must report.
 *
 * Run: node tests/fixtures/make-schema-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';

const build = {schema: 'archlab-v1', module: 'build', scene: {'case': 'atx_mid', stock: ['psu_550']}};
const numbers = {schema: 'archlab-v1', module: 'numbers'};
const memory = {schema: 'archlab-v1', module: 'memory'};
const cpu = {schema: 'archlab-v1', module: 'cpu'};
const cases = [];
const raw = (name, text, errors) => cases.push({name, raw: text, errors});
const add = (name, config, errors) => raw(name, JSON.stringify(config), errors);
const nest = (levels) => '['.repeat(levels) + ']'.repeat(levels);

add('minimal build', build, []);
add('every field of build', {
    ...build,
    preset: 'build-office',
    meta: {title: 'Kancelarijski računar', seed: 7},
    spec: {purpose: 'office', budgetMinor: 90000, mustHave: ['wifi'], ports: ['hdmi', 'usb_c']},
    constraints: {mode: 'guided', stepOrder: true},
}, []);
add('a module without its own checks yet', {...memory, scene: {anything: 1}}, []);
const proc = (scene) => ({...cpu, scene});
add('a program with events', proc({tool: 'irq', program: 'HLT', timer: 8,
    events: [{at: 0, device: 'key', value: 65}, {at: 5, device: 'button'}]}), []);
add('a transfer', proc({tool: 'transfer', bytes: 64, period: 1, isr: 100, setup: 0}), []);
add('unknown cpu tool', proc({tool: 'x'}), ['tool']);
add('bad program and timer', proc({program: 5, timer: 256, bytes: 1}), ['scene', 'program', 'timer']);
add('key event without a character', proc({events: [{at: 0, device: 'key'}]}), ['events']);
add('unknown device', proc({events: [{at: 0, device: 'mouse'}]}), ['events']);
add('event with an unknown key', proc({events: [{at: 0, device: 'button', x: 1}]}), ['events']);
add('bad transfer numbers', proc({tool: 'transfer', bytes: 0, period: 1001, isr: 0, setup: 101}),
    ['bytes', 'period', 'isr', 'setup']);
const tool = (scene, rest = {}) => ({...numbers, scene, ...rest});
add('every number tool input', tool({tool: 'add', a: '1', b: '2', base: 2, width: 8, op: 'sub'}, {constraints: {practice: true}}), []);
add('numbers with an empty scene', tool({}), []);
add('unknown tool', tool({tool: 'roman'}), ['tool']);
add('tool is a prototype key', tool({tool: 'constructor'}), ['tool']);
add('input of another tool', tool({tool: 'text', value: '1'}), ['scene']);
add('bad numbers inputs', tool({tool: 'bitwise', a: 1, b: 'x'.repeat(65), base: 3, width: 33, op: 'add'}),
    ['value', 'base', 'width', 'op']);
add('bad units', tool({tool: 'units', unit: 'TB', to: 2}), ['unit']);
add('text too long', tool({tool: 'text', text: 'a'.repeat(33)}), ['text']);
raw('width and base written with a decimal point',
    '{"schema":"archlab-v1","module":"numbers","scene":{"tool":"add","base":2.0,"width":8.0}}', []);
add('bad practice rules', tool({}, {constraints: {practice: 'yes', mode: 'free'}}), ['constraints', 'practice']);
raw('not JSON', '{', ['json']);
raw('empty text', '', ['json']);
raw('a list', '[]', ['not_object']);
raw('a number', '5', ['not_object']);
raw('null', 'null', ['not_object']);
add('wrong schema', {...numbers, schema: 'archlab-v2'}, ['schema']);
add('unknown module', {...numbers, module: 'network'}, ['module']);
add('empty object', {}, ['schema', 'module']);
add('unknown key', {...numbers, grading: {}}, ['unknown_key']);
add('bad preset', {...numbers, preset: 'Build Office'}, ['preset']);
add('preset with a final newline', {...numbers, preset: 'build-office\n'}, ['preset']);
add('meta is a list', {...numbers, meta: []}, ['meta']);
add('meta with an unknown key', {...numbers, meta: {author: 'x'}}, ['meta']);
add('title of 200 characters outside the BMP', {...numbers, meta: {title: '\u{1F600}'.repeat(200)}}, []);
add('title too long', {...numbers, meta: {title: 'č'.repeat(201)}}, ['title']);
add('title is a number', {...numbers, meta: {title: 1}}, ['title']);
add('largest seed', {...numbers, meta: {seed: 4294967295}}, []);
raw('seed written with a decimal point', '{"schema":"archlab-v1","module":"numbers","meta":{"seed":7.0}}', []);
raw('seed with a fraction', '{"schema":"archlab-v1","module":"numbers","meta":{"seed":7.5}}', ['seed']);
raw('infinite seed', '{"schema":"archlab-v1","module":"numbers","meta":{"seed":1e400}}', ['seed']);
add('seed too large', {...numbers, meta: {seed: 4294967296}}, ['seed']);
add('seed is text', {...numbers, meta: {seed: '7'}}, ['seed']);
add('negative seed', {...numbers, meta: {seed: -1}}, ['seed']);
add('scene is a list', {...numbers, scene: []}, ['scene']);
add('build without a scene', {schema: 'archlab-v1', module: 'build'}, ['scene']);
add('build with a scene that is a list', {...build, scene: []}, ['scene']);
add('build with an empty scene', {...build, scene: {}}, ['case', 'stock']);
add('assembly named as the tool', {...build, scene: {...build.scene, tool: 'assemble'}}, []);
const wires = (scene) => ({schema: 'archlab-v1', module: 'build', scene: {tool: 'ports', ...scene}});
add('cabling', wires({devices: ['keyboard', 'monitor_dp']}), []);
add('unknown build tool', {...build, scene: {...build.scene, tool: 'solder'}}, ['tool']);
add('cabling without devices', wires({}), ['devices']);
add('unknown device to plug', wires({devices: ['toaster']}), ['devices']);
add('a device twice', wires({devices: ['mouse', 'mouse']}), ['devices']);
add('cabling with a case', wires({devices: ['mouse'], 'case': 'atx_mid'}), ['scene']);
add('unknown key in the scene', {...build, scene: {...build.scene, extra: 1}}, ['scene']);
add('empty stock', {...build, scene: {'case': 'atx_mid', stock: []}}, ['stock']);
add('too many parts', {...build, scene: {'case': 'atx_mid', stock: Array(65).fill('ram')}}, ['stock']);
add('bad part id', {...build, scene: {'case': 'atx_mid', stock: ['<b>']}}, ['stock']);
add('stock is an object', {...build, scene: {'case': 'atx_mid', stock: {0: 'ram'}}}, ['stock']);
add('bad requirements', {...build, spec: {purpose: 'Office', budgetMinor: -1, mustHave: 'wifi', ports: [1], other: 1}},
    ['spec', 'purpose', 'budget', 'musthave', 'ports']);
add('bad rules', {...build, constraints: {mode: 'auto', stepOrder: 1, time: 5}}, ['constraints', 'mode', 'steporder']);
add('spec is text', {...build, spec: 'office'}, ['spec']);
raw('nesting at the limit', `{"schema":"archlab-v1","module":"memory","scene":{"a":${nest(30)}}}`, []);
raw('nesting over the limit', `{"schema":"archlab-v1","module":"numbers","scene":{"a":${nest(31)}}}`, ['too_deep']);
raw('nesting far over the limit', `{"schema":"archlab-v1","module":"numbers","scene":{"a":${nest(600)}}}`, ['too_deep']);
raw('too large', `{"schema":"archlab-v1","module":"numbers"}${' '.repeat(256 * 1024)}`, ['too_large']);

writeFileSync(new URL('schema-vectors.json', import.meta.url), `[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
process.stdout.write(`${cases.length} cases\n`);

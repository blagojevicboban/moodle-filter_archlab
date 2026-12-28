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
 * Scheduling, memory and file permissions: textbook cases, and what a question accepts.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as sched from '../../amd/src/engine/sched-lazy.js';
import * as memory from '../../amd/src/engine/memory-lazy.js';
import * as fs from '../../amd/src/engine/fs-lazy.js';

const procs = (list) => list.map(([id, arrival, burst, priority = 1]) => ({id, arrival, burst, priority}));
const run = (algo, list, quantum = 2) => sched.simulate(sched.normalize({algo, quantum, procs: procs(list)}));
const book = [['a', 0, 7], ['b', 2, 4], ['c', 4, 1], ['d', 5, 4]];

test('FCFS', () => {
    const r = run('fcfs', [['p1', 0, 24], ['p2', 0, 3], ['p3', 0, 3]]);
    assert.equal(r.totalWait, 51);
    assert.equal(r.totalTurn, 81);
});

test('SJF and SRTF', () => {
    const sjf = run('sjf', book);
    assert.deepEqual(sjf.order, ['a', 'c', 'b', 'd']);
    assert.equal(sjf.totalWait, 16);
    const srtf = run('srtf', book);
    assert.deepEqual(srtf.order, ['a', 'b', 'c', 'b', 'd', 'a']);
    assert.equal(srtf.totalWait, 12);
});

test('round robin and priority', () => {
    const rr = run('rr', [['p1', 0, 24], ['p2', 0, 3], ['p3', 0, 3]], 4);
    assert.equal(rr.totalWait, 17);
    const priority = run('priority', [['a', 0, 10, 3], ['b', 0, 1, 1], ['c', 0, 2, 4], ['d', 0, 1, 5], ['e', 0, 5, 2]]);
    assert.deepEqual(priority.order, ['b', 'e', 'a', 'c', 'd']);
});

test('the processor can be idle', () => {
    const r = run('fcfs', [['a', 3, 2]]);
    assert.deepEqual(r.slices, [{id: '', start: 0, end: 3}, {id: 'a', start: 3, end: 5}]);
    assert.equal(r.totalWait, 0);
    assert.equal(sched.average(17, 3), '5.67');
    assert.equal(sched.average(1, 2), '0.50');
});

test('a new arrival goes before the preempted process in round robin', () => {
    const r = run('rr', [['a', 0, 4], ['b', 1, 2], ['c', 2, 2]], 2);
    assert.deepEqual(r.order, ['a', 'b', 'c', 'a']);
});

test('page replacement', () => {
    const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
    const faults = (algo) => memory.paging(memory.normalize({tool: 'paging', algo, frames: 3, refs})).faults;
    assert.equal(faults('fifo'), 15);
    assert.equal(faults('lru'), 12);
    assert.equal(faults('opt'), 9);
});

test('address translation', () => {
    const scene = (address) => memory.normalize({tool: 'translate', pageSize: 1024, table: [5, 2, -1], address});
    assert.deepEqual(memory.translate(scene(1030)), {page: 1, offset: 6, frame: 2, physical: 2054});
    assert.equal(memory.translate(scene(2100)).physical, null);
    assert.equal(memory.translate(scene(9000)).physical, null);
});

test('cache', () => {
    const hits = (ways) => memory.cache(memory.normalize({tool: 'cache', lines: 4, ways, block: 1, algo: 'lru',
        addresses: [0, 4, 0, 4]})).hits;
    assert.equal(hits(1), 0);
    assert.equal(hits(2), 2);
});

test('chmod', () => {
    assert.equal(fs.octal(fs.chmod(0o644, 'u+x')), '744');
    assert.equal(fs.octal(fs.chmod(0o644, 'go-r')), '600');
    assert.equal(fs.octal(fs.chmod(0o644, 'a=r')), '444');
    assert.equal(fs.octal(fs.chmod(0o777, 'o=')), '770');
    assert.equal(fs.chmod(0o644, '8'), null);
    assert.equal(fs.symbolic(0o640), 'rw-r-----');
});

test('access follows the owner first', () => {
    const node = {owner: 'ana', group: 'dev', mode: 0o070, type: 'f'};
    assert.equal(fs.can(node, 'ana', ['dev'], 'r'), false);
    assert.equal(fs.can(node, 'marko', ['dev'], 'r'), true);
    assert.equal(fs.can(node, 'guest', [], 'r'), false);
    assert.equal(fs.can(node, 'root', [], 'w'), true);
    assert.equal(fs.can({...node, mode: 0o600}, 'root', [], 'x'), false);
});

test('questions grade what they ask', () => {
    const config = {scene: {algo: 'fcfs', procs: procs([['a', 0, 3], ['b', 1, 2]])}, spec: {asks: {order: true, wait: true, turn: false}}};
    assert.deepEqual(sched.expected(config), {order: 'a,b', wait: '2'});
    assert.deepEqual(sched.check(config, {order: 'A, B', wait: ' 2 '}), {right: 2, total: 2});
    assert.deepEqual(sched.check(config, {order: 'b,a', wait: '3'}), {right: 0, total: 2});
    const m = {scene: {tool: 'translate', pageSize: 16, table: [3], address: 5}};
    assert.deepEqual(memory.check(m, {physical: '0x35'}), {right: 1, total: 1});
    const f = {scene: {nodes: [{path: '/a', owner: 'ana', group: 'dev', mode: '640'}], users: {marko: ['dev']},
        ops: [{op: 'chmod', path: '/a', mode: 'g+w'}]}, spec: {path: '/a', user: 'marko', access: 'w'}};
    assert.deepEqual(fs.expected(f), {mode: '660', access: 'yes'});
    assert.deepEqual(fs.check(f, {mode: '0660', access: 'Yes'}), {right: 2, total: 2});
});

test('every ready exercise opens and shows a result', async() => {
    const {PRESETS} = await import('../../amd/src/presets-lazy.js');
    const {MEMORY, PROCESSES, FILES} = await import('../../amd/src/modules/os_model-lazy.js');
    const defs = {memory: MEMORY, processes: PROCESSES, files: FILES};
    const str = (key) => key;
    const found = PRESETS.filter((p) => defs[p.module]);
    assert.equal(found.length, 12);
    found.forEach((p) => {
        const def = defs[p.module];
        const params = def.defaults(p.scene.tool, p.scene);
        const scene = def.toScene(p.scene.tool, params);
        assert.ok(scene, p.preset);
        const model = def.view(p.scene.tool, scene, str, false, params);
        assert.ok(!model.error, p.preset);
        assert.ok(model.tables.length > 0 && model.tables.every((t) => t.rows.length > 0), p.preset);
        assert.ok(model.results.length > 0, p.preset);
    });
});

test('the inputs of every tool make a scenario and the tools can be switched', async() => {
    const {MEMORY} = await import('../../amd/src/modules/os_model-lazy.js');
    MEMORY.tools.forEach((tool) => {
        const params = MEMORY.defaults(tool, null);
        assert.ok(MEMORY.toScene(tool, params), tool);
    });
    assert.equal(MEMORY.toScene('paging', {algo: 'fifo', frames: '0', refs: '1 2'}), null);
});

test('every string the workspace asks for exists in the language file', async() => {
    const {readFileSync} = await import('node:fs');
    const source = readFileSync(new URL('../../amd/src/modules/labtool-lazy.js', import.meta.url), 'utf8');
    const keys = source.match(/export const KEYS = \[([\s\S]*?)\];/)[1].match(/'([a-zA-Z_]+)'/g).map((k) => k.slice(1, -1));
    const lang = readFileSync(new URL('../../lang/en/filter_archlab.php', import.meta.url), 'utf8');
    keys.filter((key) => key !== 'decsep').forEach((key) => assert.ok(lang.includes(`$string['${key}']`), key));
    // Every string the model asks for with a fixed name is in the list.
    const model = readFileSync(new URL('../../amd/src/modules/os_model-lazy.js', import.meta.url), 'utf8');
    [...model.matchAll(/str\('([a-z_A-Z]+)'/g)].forEach((m) => assert.ok(keys.includes(m[1]), m[1]));
});

test('a string with {$a} is always called with its value', () => {
    const src = new URL('../../amd/src/', import.meta.url);
    const lang = readFileSync(new URL('../../lang/en/filter_archlab.php', import.meta.url), 'utf8');
    const needs = new Set([...lang.matchAll(/^\$string\['([^']+)'\] = '[^\n]*\{\$a/gm)].map((m) => m[1]));
    assert.ok(needs.has('head_frame'));
    const bad = readdirSync(src, {recursive: true}).filter((f) => f.endsWith('.js')).flatMap((f) =>
        [...readFileSync(new URL(String(f).replaceAll('\\', '/'), src), 'utf8').matchAll(/\bstr\('([a-z0-9_]+)'\)/g)]
            .filter((m) => needs.has(m[1])).map((m) => `${f}: ${m[1]}`));
    assert.deepEqual(bad, []);
});

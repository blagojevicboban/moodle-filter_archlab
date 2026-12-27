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
 * Writes the cases the JavaScript and the PHP engines of scheduling, memory and file permissions are tested with.
 * Run: node tests/fixtures/make-os-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import * as sched from '../../amd/src/engine/sched-lazy.js';
import * as memory from '../../amd/src/engine/memory-lazy.js';
import * as fs from '../../amd/src/engine/fs-lazy.js';

let state = 4099;
const random = (limit) => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % limit;
};
const between = (min, max) => min + random(max - min + 1);
const pick = (list) => list[random(list.length)];

const schedScene = () => {
    const count = between(1, 6);
    return {
        algo: pick(sched.ALGOS),
        quantum: between(1, 4),
        procs: Array.from({length: count}, (_, i) => ({
            id: `p${i + 1}`, arrival: between(0, 8), burst: between(1, 7), priority: between(0, 4),
        })),
    };
};

const schedCases = [];
for (let i = 0; i < 150; i++) {
    const scene = schedScene();
    const run = sched.simulate(sched.normalize(scene));
    schedCases.push({scene, result: {slices: run.slices, stats: run.stats, totalWait: run.totalWait, totalTurn: run.totalTurn,
        order: run.order}});
}
// Scenes that are not acceptable.
const badSched = [
    {algo: 'lifo', procs: [{id: 'a', arrival: 0, burst: 1}]},
    {algo: 'fcfs', procs: []},
    {algo: 'fcfs', procs: [{id: 'a', arrival: 0, burst: 0}]},
    {algo: 'fcfs', procs: [{id: 'a', arrival: 0, burst: 1}, {id: 'a', arrival: 1, burst: 1}]},
    {algo: 'rr', quantum: 0, procs: [{id: 'a', arrival: 0, burst: 1}]},
    {algo: 'fcfs', procs: [{id: 'A', arrival: 0, burst: 1}]},
];

const memScene = () => {
    const tool = pick(memory.TOOLS);
    if (tool === 'paging') {
        return {tool, algo: pick(memory.PAGING_ALGOS), frames: between(1, 5),
            refs: Array.from({length: between(1, 20)}, () => between(0, 7))};
    }
    if (tool === 'translate') {
        const pageSize = pick([16, 64, 256, 1024, 4096]);
        const table = Array.from({length: between(1, 8)}, () => between(-1, 20));
        return {tool, pageSize, table, address: between(0, pageSize * 10 - 1)};
    }
    const lines = pick([1, 2, 4, 8, 16]);
    return {tool, algo: pick(memory.CACHE_ALGOS), lines, ways: pick([1, 2, 4].filter((w) => w <= lines)),
        block: pick([1, 2, 4, 8]), addresses: Array.from({length: between(1, 24)}, () => between(0, 127))};
};
const memCases = [];
for (let i = 0; i < 200; i++) {
    const scene = memScene();
    const norm = memory.normalize(scene);
    const run = norm.tool === 'paging' ? memory.paging(norm) : (norm.tool === 'translate' ? memory.translate(norm) : memory.cache(norm));
    memCases.push({scene, result: run});
}
const badMem = [
    {tool: 'paging', algo: 'fifo', frames: 0, refs: [1]},
    {tool: 'paging', algo: 'mru', frames: 2, refs: [1]},
    {tool: 'paging', algo: 'fifo', frames: 2, refs: []},
    {tool: 'translate', pageSize: 100, table: [1], address: 5},
    {tool: 'translate', pageSize: 64, table: [], address: 5},
    {tool: 'cache', lines: 3, block: 1, addresses: [1]},
    {tool: 'cache', lines: 4, ways: 8, block: 1, addresses: [1]},
    {tool: 'tlb'},
];

const names = ['ana', 'marko', 'jelena', 'root', 'guest'];
const groups = ['staff', 'dev', 'admin'];
const modeText = () => `${between(0, 7)}${between(0, 7)}${between(0, 7)}`;
const symbolicText = () => Array.from({length: between(1, 3)}, () => `${pick(['', 'u', 'g', 'o', 'a', 'ug', 'go'])}${pick(['+', '-', '='])}${pick(['', 'r', 'w', 'x', 'rw', 'rx', 'rwx'])}`)
    .join(',');
const fsScene = () => {
    const nodes = Array.from({length: between(1, 4)}, (_, i) => ({
        path: `/data/f${i}`, type: pick(['f', 'f', 'd']), owner: pick(names), group: pick(groups), mode: modeText(),
    }));
    const users = {};
    names.slice(0, between(1, 4)).forEach((name) => {
        users[name] = Array.from(new Set(Array.from({length: between(0, 2)}, () => pick(groups))));
    });
    const ops = Array.from({length: between(0, 3)}, () => (random(3) ? {op: 'chmod', path: pick(nodes).path,
        mode: random(2) ? modeText() : symbolicText()} : {op: 'chown', path: pick(nodes).path, owner: pick(names),
        group: random(2) ? pick(groups) : undefined}));
    return {tool: 'perms', nodes, users, ops};
};
const fsCases = [];
for (let i = 0; i < 200; i++) {
    const scene = JSON.parse(JSON.stringify(fsScene()));
    const norm = fs.normalize(scene);
    const done = norm ? fs.apply(norm) : null;
    const access = norm && done ? Object.keys(norm.users).concat(['root', 'nobody']).map((user) => ({user,
        access: done.nodes.map((n) => fs.ACCESS.map((a) => fs.can(n, user, norm.users[user] || [], a)))})) : null;
    fsCases.push({scene, ok: !!norm && !!done, nodes: done ? done.nodes : null, access});
}
const modes = [];
for (let i = 0; i < 100; i++) {
    const start = between(0, 511);
    const text = random(2) ? modeText() : symbolicText();
    modes.push({start, text, result: fs.chmod(start, text)});
}
['', '8', '1234', 'u+q', 'x', '+', 'u+x,', 'u=rwx,go=', 'a+x', 'a-rwx'].forEach((text) => {
    modes.push({start: 0o644, text, result: fs.chmod(0o644, text)});
});

// Whole checks: the right response and a wrong one for every question.
const checks = [];
const addCheck = (kind, config, module) => {
    const expect = {sched, memory, fs}[module].expected(config);
    if (!expect) {
        checks.push({kind, config, expected: null, right: null, wrong: null});
        return;
    }
    const wrong = Object.fromEntries(Object.entries(expect).map(([ask, v]) => [ask, ask === 'access' ? (v === 'yes' ? 'no' : 'yes') : `${v}9`]));
    const variants = [expect, wrong, {}, Object.fromEntries(Object.entries(expect).map(([ask, v]) => [ask, ` ${String(v).toUpperCase()} `]))];
    checks.push({kind, config, expected: expect, results: variants.map((response) => ({response,
        result: {sched, memory, fs}[module].check(config, response)}))});
};
for (let i = 0; i < 40; i++) {
    addCheck('schedule', {scene: schedScene(), spec: random(2) ? {asks: {order: !!random(2), wait: true, turn: !!random(2)}} : {}}, 'sched');
    addCheck('paging', {scene: memScene()}, 'memory');
    const scene = JSON.parse(JSON.stringify(fsScene()));
    addCheck('fs_perm', {scene, spec: {path: pick(scene.nodes).path, user: pick(names), access: pick(['r', 'w', 'x'])}}, 'fs');
}
addCheck('fs_perm', {scene: fsScene(), spec: {path: '/nowhere'}}, 'fs');
addCheck('schedule', {scene: badSched[0]}, 'sched');

writeFileSync(new URL('./os-vectors.json', import.meta.url), JSON.stringify({
    sched: schedCases, badSched, memory: memCases, badMem, fs: fsCases, modes, checks,
}));
console.log(`sched ${schedCases.length}, memory ${memCases.length}, fs ${fsCases.length}, modes ${modes.length}, checks ${checks.length}`);

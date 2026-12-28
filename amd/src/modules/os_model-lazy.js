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
 * The tools of scheduling, memory and file permissions: their inputs as text, the scenario they make, and the tables
 * that show the result. Every cell that is computed is an answer cell, so that a learner can fill it in first.
 *
 * @module     filter_archlab/modules/os_model-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import * as sched from '../engine/sched-lazy';
import * as memory from '../engine/memory-lazy';
import * as fs from '../engine/fs-lazy';

const plain = (value) => ({text: String(value)});
// Base 0 compares the text as written; 10 compares numbers.
const answer = (value, base = 10) => ({text: String(value), answer: true, base});
const joinWords = (list) => list.join(' ');
const words = (text) => String(text).split(/[\s,;]+/).filter((w) => w !== '');
const WHOLE = /^\d{1,6}$/;
const whole = (text) => (WHOLE.test(String(text).trim()) ? Number(text) : NaN);
const wholes = (text) => words(text).map(whole);

/**
 * The scenario of a tool as the text of its inputs.
 *
 * @param {Object} scene
 * @param {Object} fallback
 * @returns {Object}
 */
const textOf = (scene, fallback) => {
    const out = {};
    Object.keys(fallback).forEach((name) => {
        out[name] = scene && scene[name] !== undefined ? scene[name] : fallback[name];
    });
    return out;
};

// Scheduling.

const SCHED_FALLBACK = {algo: 'fcfs', quantum: 2, procs: [
    {id: 'p1', arrival: 0, burst: 5, priority: 2}, {id: 'p2', arrival: 1, burst: 3, priority: 1},
    {id: 'p3', arrival: 2, burst: 1, priority: 3},
]};

const procLines = (procs) => procs.map((p) => [p.id, p.arrival, p.burst, p.priority === undefined ? 1 : p.priority]
    .join(' ')).join('\n');

const schedView = (scene, str, hidden) => {
    const run = sched.simulate(scene);
    const n = scene.procs.length;
    const showPriority = scene.algo === 'priority';
    const headers = [str('head_process'), str('head_arrival'), str('head_burst')];
    if (showPriority) {
        headers.push(str('head_priority'));
    }
    headers.push(str('head_finish'), str('head_turnaround'), str('head_wait'));
    const rows = run.stats.map((s, i) => [plain(s.id), plain(s.arrival), plain(s.burst),
        ...(showPriority ? [plain(scene.procs[i].priority)] : []), answer(s.finish), answer(s.turn), answer(s.wait)]);
    const tables = [
        {title: str('table_gantt'), headers: [str('head_process'), str('head_start'), str('head_end')],
            rows: run.slices.map((s) => [answer(s.id === '' ? '-' : s.id, 0), plain(s.start), plain(s.end)])},
        {title: str('table_times'), headers, rows},
    ];
    const results = [{label: str('label_totalwait'), cell: answer(run.totalWait)},
        {label: str('label_totalturn'), cell: answer(run.totalTurn)}];
    if (!hidden) {
        results.push({label: str('label_avgwait'), cell: plain(sched.average(run.totalWait, n, str('decsep')))},
            {label: str('label_avgturn'), cell: plain(sched.average(run.totalTurn, n, str('decsep')))});
    }
    return {tables, results, gantt: hidden ? null : run.slices};
};

export const PROCESSES = {
    tools: ['schedule'],
    defaults: (tool, scene) => {
        const given = textOf(scene, SCHED_FALLBACK);
        return {algo: given.algo, quantum: String(given.quantum), procs: procLines(given.procs)};
    },
    fields: () => [{name: 'algo', kind: 'select', options: sched.ALGOS}, {name: 'quantum', kind: 'number', min: 1, max: 10},
        {name: 'procs', kind: 'area', rows: 6}],
    toScene: (tool, params) => {
        const procs = String(params.procs).split('\n').map((line) => words(line)).filter((w) => w.length > 0).map((w) => ({
            id: w[0], arrival: whole(w[1]), burst: whole(w[2]), priority: w[3] === undefined ? 1 : whole(w[3]),
        }));
        return sched.normalize({algo: params.algo, quantum: whole(params.quantum), procs});
    },
    view: (tool, scene, str, hidden) => schedView(scene, str, hidden),
};

// Memory.

const MEMORY_FALLBACK = {
    paging: {algo: 'fifo', frames: 3, refs: [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3]},
    translate: {pageSize: 1024, table: [5, 2, -1, 7], address: 1030},
    cache: {algo: 'lru', lines: 4, ways: 2, block: 4, addresses: [0, 4, 8, 0, 16, 4, 0, 32]},
};

const frameText = (f) => (f === null ? '-' : String(f));

const pagingView = (scene, str, hidden) => {
    const run = memory.paging(scene);
    const headers = [str('head_step'), str('head_page')];
    for (let i = 1; i <= scene.frames; i++) {
        headers.push(str('head_frame', i));
    }
    headers.push(str('head_result'));
    const rows = run.rows.map((r, t) => [plain(t + 1), plain(r.page), ...r.frames.map((f) => answer(frameText(f), 0)),
        answer(str(r.hit ? 'word_hit' : 'word_fault'), 0)]);
    const results = [{label: str('label_faults'), cell: answer(run.faults)}];
    if (!hidden) {
        results.push({label: str('label_hits'), cell: plain(run.rows.length - run.faults)});
    }
    return {tables: [{title: str('table_paging'), headers, rows}], results};
};

const translateView = (scene, str) => {
    const run = memory.translate(scene);
    const table = {title: str('table_pagetable'), headers: [str('head_page'), str('label_frame')],
        rows: scene.table.map((f, i) => [plain(i), plain(f < 0 ? '-' : f)])};
    const results = [{label: str('label_page'), cell: answer(run.page)}, {label: str('label_offset'), cell: answer(run.offset)},
        {label: str('label_frame'), cell: answer(run.frame < 0 ? '-' : run.frame, 0)},
        {label: str('label_physical'), cell: answer(run.physical === null ? str('word_fault') : run.physical, 0)}];
    return {tables: [table], results};
};

const cacheView = (scene, str) => {
    const run = memory.cache(scene);
    const headers = [str('head_step'), str('head_address'), str('head_block'), str('head_set'), str('head_tag'),
        str('head_result')];
    const rows = run.rows.map((r, t) => [plain(t + 1), plain(r.address), answer(r.block), answer(r.set), answer(r.tag),
        answer(str(r.hit ? 'word_hit' : 'word_miss'), 0)]);
    return {tables: [{title: str('table_cache'), headers, rows}],
        results: [{label: str('label_hits'), cell: answer(run.hits)}, {label: str('label_misses'),
            cell: answer(run.rows.length - run.hits)}]};
};

const MEMORY_FIELDS = {
    paging: [{name: 'algo', kind: 'select', options: memory.PAGING_ALGOS}, {name: 'frames', kind: 'number', min: 1, max: 8},
        {name: 'refs', kind: 'text'}],
    translate: [{name: 'pageSize', kind: 'select', options: [16, 64, 256, 1024, 4096]}, {name: 'table', kind: 'text'},
        {name: 'address', kind: 'number', min: 0, max: 65535}],
    cache: [{name: 'algo', kind: 'select', options: memory.CACHE_ALGOS}, {name: 'lines', kind: 'number', min: 1, max: 64},
        {name: 'ways', kind: 'number', min: 1, max: 64}, {name: 'block', kind: 'number', min: 1, max: 64},
        {name: 'addresses', kind: 'text'}],
};

export const MEMORY = {
    tools: memory.TOOLS,
    defaults: (tool, scene) => {
        const given = textOf(scene && scene.tool === tool ? scene : null, MEMORY_FALLBACK[tool]);
        const params = {};
        Object.entries(given).forEach(([name, value]) => {
            const item = (v) => (name === 'table' && v < 0 ? '-' : v);
            params[name] = Array.isArray(value) ? joinWords(value.map(item)) : String(value);
        });
        return params;
    },
    fields: (tool) => MEMORY_FIELDS[tool],
    toScene: (tool, params) => {
        if (tool === 'paging') {
            return memory.normalize({tool, algo: params.algo, frames: whole(params.frames), refs: wholes(params.refs)});
        }
        if (tool === 'translate') {
            const table = words(params.table).map((w) => (w === '-' ? -1 : whole(w)));
            return memory.normalize({tool, pageSize: whole(params.pageSize), table, address: whole(params.address)});
        }
        return memory.normalize({tool, algo: params.algo, lines: whole(params.lines), ways: whole(params.ways),
            block: whole(params.block), addresses: wholes(params.addresses)});
    },
    view: (tool, scene, str, hidden) => {
        const views = {paging: pagingView, translate: translateView, cache: cacheView};
        return views[tool](scene, str, hidden);
    },
};

// File permissions.

const FILES_FALLBACK = {
    nodes: [{path: '/srv/report.txt', type: 'f', owner: 'ana', group: 'staff', mode: '640'},
        {path: '/srv/tools', type: 'd', owner: 'ana', group: 'dev', mode: '750'}],
    users: {ana: ['staff'], marko: ['dev', 'staff'], guest: []},
    ops: [{op: 'chmod', path: '/srv/report.txt', mode: 'g+w'}],
};

const nodeLines = (nodes) => nodes.map((n) => `${n.path} ${n.type || 'f'} ${n.owner} ${n.group} ${n.mode}`).join('\n');
const userLines = (users) => Object.entries(users).map(([name, groups]) => `${name}: ${groups.join(' ')}`.trim()).join('\n');
const opLines = (ops) => ops.map((o) => (o.op === 'chmod' ? `chmod ${o.path} ${o.mode}`
    : `chown ${o.path} ${o.owner === undefined ? '-' : o.owner} ${o.group === undefined ? '-' : o.group}`)).join('\n');

const filesScene = (params) => {
    const lines = (text) => String(text).split('\n').map((line) => line.trim()).filter((line) => line !== '');
    const nodes = lines(params.nodes).map((line) => {
        const w = words(line);
        return {path: w[0], type: w[1], owner: w[2], group: w[3], mode: w[4]};
    });
    const users = {};
    lines(params.users).forEach((line) => {
        const [name, rest = ''] = line.split(':');
        users[name.trim()] = words(rest);
    });
    const ops = lines(params.ops).map((line) => {
        const w = words(line);
        if (w[0] === 'chown') {
            return {op: 'chown', path: w[1], owner: w[2] === '-' ? undefined : w[2], group: w[3] === '-' ? undefined : w[3]};
        }
        return {op: w[0], path: w[1], mode: w[2]};
    });
    return fs.normalize({tool: 'perms', nodes, users, ops});
};

const filesView = (scene, str, hidden, params) => {
    const done = fs.apply(scene);
    if (!done) {
        return {error: str('error_chmod')};
    }
    const rows = done.nodes.map((n) => [plain(n.path), plain(n.type === 'd' ? str('word_dir') : str('word_file')),
        answer(n.owner, 0), answer(n.group, 0), answer(fs.symbolic(n.mode), 0), answer(fs.octal(n.mode), 0)]);
    const tables = [{title: str('table_perms'), headers: [str('head_path'), str('head_type'), str('head_owner'),
        str('head_group'), str('head_symbolic'), str('head_octal')], rows}];
    const results = [];
    const target = done.nodes.find((n) => n.path === params.path);
    const known = params.user === 'root' || scene.users[params.user] !== undefined;
    if (target && known) {
        const yes = fs.can(target, params.user, scene.users[params.user] || [], params.access);
        results.push({label: str('label_access', `${params.user} ${str(`access_${params.access}`)} ${params.path}`),
            cell: answer(str(yes ? 'word_yes' : 'word_no'), 0)});
    }
    return {tables, results};
};

export const FILES = {
    tools: ['perms'],
    defaults: (tool, scene) => {
        const given = textOf(scene, FILES_FALLBACK);
        const first = given.nodes[0];
        const user = Object.keys(given.users)[0] || 'root';
        return {nodes: nodeLines(given.nodes), users: userLines(given.users), ops: opLines(given.ops),
            path: first.path, user, access: 'r'};
    },
    fields: () => [{name: 'nodes', kind: 'area', rows: 4}, {name: 'users', kind: 'area', rows: 3},
        {name: 'ops', kind: 'area', rows: 3}, {name: 'path', kind: 'text'}, {name: 'user', kind: 'text'},
        {name: 'access', kind: 'select', options: fs.ACCESS}],
    toScene: (tool, params) => filesScene(params),
    view: (tool, scene, str, hidden, params) => filesView(scene, str, hidden, params),
};

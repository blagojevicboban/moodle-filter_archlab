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
 * Ready exercises of scheduling, memory and file permissions. Pure data without Moodle imports.
 *
 * @module     filter_archlab/presets_os-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const proc = (id, arrival, burst, priority = 1) => ({id, arrival, burst, priority});

const schedule = (id, algo, procs, quantum = 2) => ({
    schema: 'archlab-v1', module: 'processes', preset: id, scene: {tool: 'schedule', algo, quantum, procs},
    constraints: {practice: true},
});

const memory = (id, scene) => ({
    schema: 'archlab-v1', module: 'memory', preset: id, scene, constraints: {practice: true},
});

const files = (id, scene) => ({
    schema: 'archlab-v1', module: 'files', preset: id, scene: {tool: 'perms', ...scene}, constraints: {practice: true},
});

const BOOK = [proc('p1', 0, 7, 3), proc('p2', 2, 4, 1), proc('p3', 4, 1, 4), proc('p4', 5, 4, 2)];
const REFS = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];

export default [
    schedule('sched-fcfs', 'fcfs', [proc('p1', 0, 24), proc('p2', 1, 3), proc('p3', 2, 3)]),
    schedule('sched-sjf', 'sjf', BOOK),
    schedule('sched-srtf', 'srtf', BOOK),
    schedule('sched-rr', 'rr', [proc('p1', 0, 5), proc('p2', 1, 3), proc('p3', 2, 1), proc('p4', 3, 2)], 2),
    schedule('sched-priority', 'priority', BOOK),
    memory('mem-fifo', {tool: 'paging', algo: 'fifo', frames: 3, refs: REFS}),
    memory('mem-lru', {tool: 'paging', algo: 'lru', frames: 3, refs: REFS}),
    memory('mem-opt', {tool: 'paging', algo: 'opt', frames: 3, refs: REFS}),
    memory('mem-translate', {tool: 'translate', pageSize: 1024, table: [5, 2, -1, 7], address: 3100}),
    memory('mem-cache', {tool: 'cache', algo: 'lru', lines: 4, ways: 2, block: 4, addresses: [0, 4, 8, 0, 16, 4, 0, 32]}),
    files('files-chmod', {
        nodes: [{path: '/srv/report.txt', type: 'f', owner: 'ana', group: 'staff', mode: '640'},
            {path: '/srv/tools', type: 'd', owner: 'ana', group: 'dev', mode: '750'}],
        users: {ana: ['staff'], marko: ['dev', 'staff'], guest: []},
        ops: [{op: 'chmod', path: '/srv/report.txt', mode: 'g+w'}, {op: 'chmod', path: '/srv/tools', mode: 'o+rx'}],
    }),
    files('files-access', {
        nodes: [{path: '/home/ana/diary.txt', type: 'f', owner: 'ana', group: 'staff', mode: '070'}],
        users: {ana: ['staff'], marko: ['staff'], guest: []},
        ops: [{op: 'chown', path: '/home/ana/diary.txt', owner: 'marko'}],
    }),
];

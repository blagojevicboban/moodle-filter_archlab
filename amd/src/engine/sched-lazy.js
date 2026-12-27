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
 * Process scheduling: FCFS, SJF, SRTF, round robin and priority, as a Gantt chart with waiting and turnaround times.
 * Whole numbers only. The PHP twin is qtype_archlab\local\engine\sched.
 *
 * @module     filter_archlab/engine/sched-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const ALGOS = ['fcfs', 'sjf', 'srtf', 'rr', 'priority'];

/** Limits of a scenario. */
export const LIMITS = {procs: 8, arrival: 100, burst: 30, priority: 9, quantum: 10};

const ID = /^[a-z0-9_]{1,16}$/;

const isProc = (p, ids) => {
    const priority = p && p.priority !== undefined ? p.priority : 1;
    return !!p && typeof p.id === 'string' && ID.test(p.id) && !ids.has(p.id)
        && Number.isInteger(p.arrival) && p.arrival >= 0 && p.arrival <= LIMITS.arrival
        && Number.isInteger(p.burst) && p.burst >= 1 && p.burst <= LIMITS.burst
        && Number.isInteger(priority) && priority >= 0 && priority <= LIMITS.priority;
};

/**
 * The scenario in a safe form, or null when it is not acceptable.
 *
 * @param {Object} scene algo, quantum, procs
 * @returns {?{algo: string, quantum: number, procs: Object[]}}
 */
export const normalize = (scene) => {
    if (!scene || !ALGOS.includes(scene.algo) || !Array.isArray(scene.procs)
        || scene.procs.length < 1 || scene.procs.length > LIMITS.procs) {
        return null;
    }
    const quantum = scene.quantum === undefined ? 2 : scene.quantum;
    if (!Number.isInteger(quantum) || quantum < 1 || quantum > LIMITS.quantum) {
        return null;
    }
    const ids = new Set();
    const procs = [];
    for (const p of scene.procs) {
        if (!isProc(p, ids)) {
            return null;
        }
        ids.add(p.id);
        procs.push({id: p.id, arrival: p.arrival, burst: p.burst, priority: p.priority === undefined ? 1 : p.priority});
    }
    return {algo: scene.algo, quantum, procs};
};

/**
 * The sort key of the process a non-preemptive or shortest remaining time rule chooses: smaller is better.
 *
 * @param {string} algo
 * @param {Object} p
 * @param {number} index
 * @param {number} remaining
 * @returns {number[]}
 */
const keyOf = (algo, p, index, remaining) => {
    if (algo === 'sjf') {
        return [p.burst, p.arrival, index];
    }
    if (algo === 'srtf') {
        return [remaining, p.arrival, index];
    }
    if (algo === 'priority') {
        return [p.priority, p.arrival, index];
    }
    return [p.arrival, index];
};

const less = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if ((a[i] || 0) !== (b[i] || 0)) {
            return (a[i] || 0) < (b[i] || 0);
        }
    }
    return false;
};

/**
 * Run a scheduling scenario one time unit at a time.
 *
 * @param {Object} scene a scenario that normalize() accepted
 * @returns {{slices: Object[], stats: Object[], totalWait: number, totalTurn: number, order: string[]}}
 */
export const simulate = (scene) => {
    const {algo, quantum, procs} = scene;
    const n = procs.length;
    const remaining = procs.map((p) => p.burst);
    const finish = new Array(n).fill(0);
    const queue = [];
    const unit = [];
    let current = -1;
    let used = 0;
    let done = 0;
    for (let t = 0; done < n && t < 100000; t++) {
        if (algo === 'rr') {
            procs.forEach((p, i) => {
                if (p.arrival === t) {
                    queue.push(i);
                }
            });
        }
        if (current >= 0 && remaining[current] === 0) {
            finish[current] = t;
            done++;
            current = -1;
        } else if (current >= 0 && algo === 'rr' && used === quantum) {
            queue.push(current);
            current = -1;
        }
        if (done === n) {
            break;
        }
        if (algo === 'rr') {
            if (current < 0 && queue.length) {
                current = queue.shift();
                used = 0;
            }
        } else if (current < 0 || algo === 'srtf') {
            let best = -1;
            procs.forEach((p, i) => {
                if (p.arrival > t || remaining[i] === 0) {
                    return;
                }
                if (best < 0 || less(keyOf(algo, p, i, remaining[i]), keyOf(algo, procs[best], best, remaining[best]))) {
                    best = i;
                }
            });
            // The running process keeps the processor on a tie.
            if (algo === 'srtf' && current >= 0 && best >= 0 && remaining[current] <= remaining[best]) {
                best = current;
            }
            current = best;
        }
        unit.push(current);
        if (current >= 0) {
            remaining[current]--;
            used++;
        }
    }
    const slices = [];
    unit.forEach((index, t) => {
        const id = index < 0 ? '' : procs[index].id;
        const last = slices[slices.length - 1];
        if (last && last.id === id) {
            last.end = t + 1;
        } else {
            slices.push({id, start: t, end: t + 1});
        }
    });
    const stats = procs.map((p, i) => ({
        id: p.id, arrival: p.arrival, burst: p.burst, finish: finish[i],
        turn: finish[i] - p.arrival, wait: finish[i] - p.arrival - p.burst,
    }));
    return {
        slices,
        stats,
        totalWait: stats.reduce((sum, s) => sum + s.wait, 0),
        totalTurn: stats.reduce((sum, s) => sum + s.turn, 0),
        order: slices.filter((s) => s.id !== '').map((s) => s.id),
    };
};

/**
 * A total divided by a count as a decimal text with two places, rounded half up, in whole numbers.
 *
 * @param {number} total
 * @param {number} count
 * @param {string} separator
 * @returns {string}
 */
export const average = (total, count, separator = '.') => {
    const hundredths = Math.floor((total * 200 + count) / (2 * count));
    return `${Math.floor(hundredths / 100)}${separator}${String(hundredths % 100).padStart(2, '0')}`;
};

/** What a schedule question can ask. */
export const ASKS = ['order', 'wait', 'turn'];

/**
 * The right answers of a schedule question.
 *
 * @param {Object} config scene, spec.asks
 * @returns {?Object} answer text by ask
 */
export const expected = (config) => {
    const scene = normalize(config.scene);
    if (!scene) {
        return null;
    }
    const run = simulate(scene);
    const all = {order: run.order.join(','), wait: String(run.totalWait), turn: String(run.totalTurn)};
    const asks = ASKS.filter((ask) => !(config.spec && config.spec.asks) || config.spec.asks[ask]);
    return Object.fromEntries(asks.map((ask) => [ask, all[ask]]));
};

/**
 * Whether a typed answer is the right one.
 *
 * @param {string} ask
 * @param {string} right
 * @param {*} typed
 * @returns {boolean}
 */
const same = (ask, right, typed) => {
    const text = typeof typed === 'string' ? typed.trim().toLowerCase() : '';
    if (ask === 'order') {
        return text.split(/[\s,;]+/).filter((part) => part !== '').join(',') === right;
    }
    return /^\d{1,6}$/.test(text) && String(Number(text)) === right;
};

/**
 * Grade a response: one point for every ask.
 *
 * @param {Object} config
 * @param {Object} response order, wait, turn
 * @returns {{right: number, total: number}}
 */
export const check = (config, response) => {
    const want = expected(config);
    if (!want) {
        return {right: 0, total: 1};
    }
    const asks = Object.keys(want);
    return {right: asks.filter((ask) => same(ask, want[ask], response[ask])).length, total: asks.length};
};

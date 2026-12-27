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
 * File permissions: owner, group, mode, chmod (octal and symbolic), chown and the access of a user.
 * Whole numbers only. The PHP twin is qtype_archlab\local\engine\fs.
 *
 * @module     filter_archlab/engine/fs-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* eslint-disable no-bitwise */

export const ACCESS = ['r', 'w', 'x'];

const NAME = /^[a-z][a-z0-9_]{0,15}$/;
const PATH = /^\/[a-z0-9_./-]{0,60}$/;
const OCTAL = /^[0-7]{3}$/;
const SYMBOLIC = /^[ugoa]*[-+=][rwx]*(,[ugoa]*[-+=][rwx]*)*$/;
const BIT = {r: 4, w: 2, x: 1};

/**
 * The bits of a symbolic mode applied to a mode.
 *
 * @param {number} mode
 * @param {string} text for example u+x,g-w,o=r
 * @returns {number}
 */
const applySymbolic = (mode, text) => {
    let result = mode;
    text.split(',').forEach((clause) => {
        const m = /^([ugoa]*)([-+=])([rwx]*)$/.exec(clause);
        const who = m[1] === '' || m[1].includes('a') ? 'ugo' : m[1];
        const bits = [...m[3]].reduce((sum, c) => sum | BIT[c], 0);
        [...who].forEach((w) => {
            const shift = {u: 6, g: 3, o: 0}[w];
            if (m[2] === '+') {
                result |= bits << shift;
            } else if (m[2] === '-') {
                result &= ~(bits << shift);
            } else {
                result = (result & ~(7 << shift)) | (bits << shift);
            }
        });
    });
    return result;
};

/**
 * A mode after a chmod argument: three octal digits, or a symbolic expression.
 *
 * @param {number} mode
 * @param {string} text
 * @returns {?number} null when the argument is not valid
 */
export const chmod = (mode, text) => {
    if (typeof text !== 'string') {
        return null;
    }
    if (OCTAL.test(text)) {
        return parseInt(text, 8);
    }
    return text.length <= 24 && SYMBOLIC.test(text) ? applySymbolic(mode, text) : null;
};

/**
 * The rwx text of a mode.
 *
 * @param {number} mode
 * @returns {string} for example rwxr-x---
 */
export const symbolic = (mode) => [6, 3, 0].map((shift) => [4, 2, 1]
    .map((bit, i) => ((mode >> shift) & bit ? 'rwx'[i] : '-')).join('')).join('');

/**
 * The octal text of a mode.
 *
 * @param {number} mode
 * @returns {string}
 */
export const octal = (mode) => mode.toString(8).padStart(3, '0');

const isNode = (n, nodes) => !!n && typeof n.path === 'string' && PATH.test(n.path) && !nodes.some((m) => m.path === n.path)
    && (n.type === undefined || n.type === 'f' || n.type === 'd') && NAME.test(n.owner || '') && NAME.test(n.group || '')
    && OCTAL.test(n.mode || '');

const normalizeNodes = (list) => {
    if (!Array.isArray(list) || list.length < 1 || list.length > 12) {
        return null;
    }
    const nodes = [];
    for (const n of list) {
        if (!isNode(n, nodes)) {
            return null;
        }
        nodes.push({path: n.path, type: n.type || 'f', owner: n.owner, group: n.group, mode: parseInt(n.mode, 8)});
    }
    return nodes;
};

const normalizeUsers = (given) => {
    if (!given || typeof given !== 'object' || Array.isArray(given) || Object.keys(given).length > 8) {
        return null;
    }
    const users = {};
    for (const [name, groups] of Object.entries(given)) {
        if (!NAME.test(name) || !Array.isArray(groups) || groups.length > 6 || !groups.every((g) => NAME.test(g))) {
            return null;
        }
        users[name] = groups.slice();
    }
    return users;
};

const isName = (value) => value === undefined || NAME.test(value);

const normalizeOp = (op, nodes) => {
    if (!op || !nodes.some((n) => n.path === op.path)) {
        return null;
    }
    if (op.op === 'chmod' && typeof op.mode === 'string') {
        return {op: 'chmod', path: op.path, mode: op.mode};
    }
    const named = op.owner !== undefined || op.group !== undefined;
    if (op.op === 'chown' && named && isName(op.owner) && isName(op.group)) {
        return {op: 'chown', path: op.path, owner: op.owner, group: op.group};
    }
    return null;
};

/**
 * The scenario in a safe form, or null when it is not acceptable.
 *
 * @param {Object} scene tool, nodes, users, ops
 * @returns {?Object}
 */
export const normalize = (scene) => {
    if (!scene || (scene.tool !== undefined && scene.tool !== 'perms')) {
        return null;
    }
    const nodes = normalizeNodes(scene.nodes);
    const users = normalizeUsers(scene.users === undefined ? {} : scene.users);
    const given = scene.ops === undefined ? [] : scene.ops;
    if (!nodes || !users || !Array.isArray(given) || given.length > 8) {
        return null;
    }
    const ops = given.map((op) => normalizeOp(op, nodes));
    return ops.includes(null) ? null : {nodes, users, ops};
};

/**
 * Apply the operations in order.
 *
 * @param {Object} scene a scenario that normalize() accepted
 * @returns {?{nodes: Object[], steps: Object[]}} null when a chmod argument is not valid
 */
export const apply = (scene) => {
    const nodes = scene.nodes.map((n) => ({...n}));
    const steps = [];
    for (const op of scene.ops) {
        const node = nodes.find((n) => n.path === op.path);
        if (op.op === 'chmod') {
            const mode = chmod(node.mode, op.mode);
            if (mode === null) {
                return null;
            }
            node.mode = mode;
        } else {
            node.owner = op.owner === undefined ? node.owner : op.owner;
            node.group = op.group === undefined ? node.group : op.group;
        }
        steps.push({...op, mode: op.op === 'chmod' ? op.mode : undefined, after: {owner: node.owner, group: node.group,
            mode: node.mode}});
    }
    return {nodes, steps};
};

/**
 * Whether a user can do an access on a node. The owner class applies to the owner (even if it is stricter than the
 * group), then the group class to members of the group, then the class of others. root can read and write everything and
 * run what has an execute bit or is a directory. Only the named node is checked, not the directories above it.
 *
 * @param {Object} node owner, group, mode, type
 * @param {string} user
 * @param {string[]} groups of the user
 * @param {string} access r, w or x
 * @returns {boolean}
 */
export const can = (node, user, groups, access) => {
    const bit = BIT[access];
    if (user === 'root') {
        return access !== 'x' || node.type === 'd' || (node.mode & 0o111) !== 0;
    }
    if (user === node.owner) {
        return ((node.mode >> 6) & bit) !== 0;
    }
    if (groups.includes(node.group)) {
        return ((node.mode >> 3) & bit) !== 0;
    }
    return (node.mode & bit) !== 0;
};

/**
 * The right answers of a question about permissions.
 *
 * @param {Object} config scene, spec: path, user, access, asks
 * @returns {?Object} answer text by ask
 */
export const expected = (config) => {
    const scene = normalize(config.scene);
    const spec = config.spec || {};
    const done = scene ? apply(scene) : null;
    const node = done && done.nodes.find((n) => n.path === spec.path);
    if (!node) {
        return null;
    }
    const asks = {mode: true, access: !!(spec.user && spec.access), ...(spec.asks || {})};
    const all = {mode: octal(node.mode)};
    if (spec.user && ACCESS.includes(spec.access)) {
        all.access = can(node, spec.user, scene.users[spec.user] || [], spec.access) ? 'yes' : 'no';
    }
    return Object.fromEntries(Object.keys(all).filter((ask) => asks[ask]).map((ask) => [ask, all[ask]]));
};

/**
 * Grade a response: one point for every ask.
 *
 * @param {Object} config
 * @param {Object} response mode (octal digits), access (yes or no)
 * @returns {{right: number, total: number}}
 */
export const check = (config, response) => {
    const want = expected(config);
    if (!want || !Object.keys(want).length) {
        return {right: 0, total: 1};
    }
    const asks = Object.keys(want);
    const typed = (ask) => (typeof response[ask] === 'string' ? response[ask].trim().toLowerCase() : '');
    const right = asks.filter((ask) => (ask === 'mode'
        ? typed(ask).replace(/^0(?=[0-7]{3}$)/, '') === want.mode : typed(ask) === want.access)).length;
    return {right, total: asks.length};
};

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
 * What a state of a workspace amounts to, without a browser: the verdict of its goals and its fields for a card of the
 * class view.
 *
 * @module     filter_archlab/workinfo-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {parse as parseBuild, check as checkBuild, checkPorts} from './engine/build-lazy';
import {parse as parseSettings, check as checkSettings, requirements} from './engine/bios-lazy';
import {parse as parseFault, check as checkFault} from './engine/faults-lazy';
import {parse as parseInstall, check as checkInstall} from './engine/install-lazy';

const JUDGES = {
    build: (config, answer) => {
        if (config.scene.tool === 'ports') {
            return checkPorts(config.scene.devices, Object.fromEntries(answer.split(',').map((item) => item.split('='))));
        }
        return checkBuild(config, parseBuild(answer));
    },
    install: (config, answer) => (config.spec?.checks?.length ? checkInstall(config, parseInstall(answer)) : null),
    bios: (config, answer) => {
        if (config.scene.tool === 'diagnose') {
            return checkFault(config, parseFault(answer));
        }
        return requirements(config.spec).length ? checkSettings(config, parseSettings(answer)) : null;
    },
};

/**
 * The verdict of a state; null when the exercise has no goals or nothing is done.
 *
 * @param {Object} config a valid scenario
 * @param {Object} state of a workspace
 * @returns {{right: number, total: number}|null}
 */
export const outcomeOf = (config, state) => {
    if (!JUDGES[config.module] || typeof state?.answer !== 'string' || state.answer === '') {
        return null;
    }
    const result = JUDGES[config.module](config, state.answer);
    return result ? {right: result.right, total: result.total} : null;
};

/**
 * The status of a copy for the class view: ok, bad, or '' without a verdict.
 *
 * @param {Object} config
 * @param {Object} state
 * @returns {string}
 */
export const statusOf = (config, state) => {
    const outcome = outcomeOf(config, state);
    if (!outcome) {
        return '';
    }
    return outcome.right === outcome.total ? 'ok' : 'bad';
};

/**
 * The string of filter_archlab that names a field of a state.
 *
 * @param {string} name
 * @returns {string}
 */
export const fieldKey = (name) => ({
    answer: 'inst_history', note: 'report_note', tool: 'input_tool', practice: 'input_practice', order: 'irq_order',
}[name] || `input_${name}`);

/**
 * The fields of a state for a card of the class view.
 *
 * @param {Object} state
 * @param {Object} original the state the workspace started with
 * @param {function(string): string} label name of a field
 * @returns {Array<{label: string, value: string, changed: boolean}>}
 */
export const fieldsOf = (state, original, label) => Object.entries(state).map(([name, value]) => ({
    label: label(name),
    value: name === 'answer' ? String(value).split(/[;,]/).join('\n') : String(value),
    changed: original[name] !== value,
}));

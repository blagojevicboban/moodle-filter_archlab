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
 * What the read-only view of a scenario shows. Pure functions, tested in Node.
 *
 * A row has a label string key and either a text or the key of the string to show.
 *
 * @module     filter_archlab/describe
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The release in which a module that is still shown read only becomes interactive. */
export const MODULE_RELEASE = {
    cpu: '0.3', build: '0.4', bios: '0.5', memory: '0.6', processes: '0.6', files: '0.6', install: '0.7',
};

const PURPOSES = ['office'];

/**
 * An amount in the smallest unit of money as a decimal text, without floating point.
 *
 * @param {number} minor
 * @param {string} decimalSeparator
 * @returns {string}
 */
export const formatMinor = (minor, decimalSeparator) => {
    const cents = minor % 100;
    return `${(minor - cents) / 100}${decimalSeparator}${String(cents).padStart(2, '0')}`;
};

/**
 * Count equal parts, keeping the order of their first appearance.
 *
 * @param {string[]} ids
 * @returns {string[]} 'id' or 'id × n'
 */
export const countParts = (ids) => {
    const counts = new Map();
    ids.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
    return [...counts].map(([id, n]) => (n > 1 ? `${id} × ${n}` : id));
};

/**
 * The sections of a valid scenario.
 *
 * @param {Object} config
 * @param {string} decimalSeparator
 * @returns {Array<{heading: string, rows: Array<{label: string, text?: string, key?: string}>}>}
 */
export const sections = (config, decimalSeparator) => {
    if (config.module !== 'build') {
        return [];
    }
    const {scene, spec = {}, constraints = {}} = config;
    const parts = [
        {label: 'label_case', text: scene.case},
        {label: 'label_stock', text: countParts(scene.stock).join(', ')},
    ];
    const requirements = [];
    if (spec.purpose !== undefined) {
        requirements.push(PURPOSES.includes(spec.purpose)
            ? {label: 'label_purpose', key: `purpose_${spec.purpose}`}
            : {label: 'label_purpose', text: spec.purpose});
    }
    if (spec.budgetMinor !== undefined) {
        requirements.push({label: 'label_budget', text: formatMinor(spec.budgetMinor, decimalSeparator)});
    }
    if (spec.mustHave && spec.mustHave.length) {
        requirements.push({label: 'label_musthave', text: spec.mustHave.join(', ')});
    }
    if (spec.ports && spec.ports.length) {
        requirements.push({label: 'label_ports', text: spec.ports.join(', ')});
    }
    const rules = [];
    if (constraints.mode !== undefined) {
        rules.push({label: 'label_mode', key: `mode_${constraints.mode}`});
    }
    if (constraints.stepOrder !== undefined) {
        rules.push({label: 'label_steporder', key: constraints.stepOrder ? 'yes' : 'no'});
    }
    return [
        {heading: 'section_parts', rows: parts},
        {heading: 'section_requirements', rows: requirements},
        {heading: 'section_rules', rows: rules},
    ].filter((section) => section.rows.length);
};

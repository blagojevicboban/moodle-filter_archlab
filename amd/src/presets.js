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
 * Ready exercises of ArchLab. Pure data without Moodle imports.
 *
 * @module     filter_archlab/presets
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const PRESETS = [
    {
        schema: 'archlab-v1',
        module: 'build',
        preset: 'build-office',
        meta: {seed: 7},
        scene: {
            'case': 'atx_mid',
            stock: ['psu_550', 'board_atx_s1_d5', 'cpu_s1_6c', 'cooler_s1_tower', 'ram_d5_16', 'ram_d5_16',
                'ssd_m2_512', 'gpu_pcie_8g'],
        },
        spec: {purpose: 'office', budgetMinor: 90000, mustHave: ['wifi'], ports: ['hdmi', 'usb_c']},
        constraints: {mode: 'guided', stepOrder: true},
    },
];

/**
 * The string key (of filter_archlab) of the name of a preset.
 *
 * @param {string} id
 * @returns {string}
 */
export const presetStringKey = (id) => `preset_${id.replace(/-/g, '_')}`;

/**
 * A copy of a preset.
 *
 * @param {string} id
 * @returns {Object|null}
 */
export const presetById = (id) => {
    const preset = PRESETS.find((p) => p.preset === id);
    return preset ? JSON.parse(JSON.stringify(preset)) : null;
};

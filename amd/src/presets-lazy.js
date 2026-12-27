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
 * @module     filter_archlab/presets-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import INSTALL_PRESETS from './presets_install-lazy';
import CPU_PRESETS from './presets_cpu-lazy';
import BIOS_PRESETS from './presets_bios-lazy';
import OS_PRESETS from './presets_os-lazy';
import REVIEW_PRESETS from './presets_review-lazy';

export const PRESETS = [
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-dec-bin',
        scene: {tool: 'convert', value: '45', from: 10, to: 2},
        constraints: {practice: true},
    },
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-bin-hex',
        scene: {tool: 'convert', value: '10110110', from: 2, to: 16},
        constraints: {practice: true},
    },
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-twos',
        scene: {tool: 'twos', value: '-45', width: 8},
        constraints: {practice: true},
    },
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-overflow',
        scene: {tool: 'add', a: '01111111', b: '00000001', base: 2, width: 8, op: 'add'},
        constraints: {practice: true},
    },
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-bitwise',
        scene: {tool: 'bitwise', a: '11001010', b: '00001111', base: 2, width: 8, op: 'and'},
        constraints: {practice: true},
    },
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-utf8',
        scene: {tool: 'text', text: 'Aš ћ'},
        constraints: {practice: false},
    },
    {
        schema: 'archlab-v1',
        module: 'numbers',
        preset: 'numbers-units',
        scene: {tool: 'units', value: '500', unit: 'GB', to: 'GiB'},
        constraints: {practice: false},
    },
    ...CPU_PRESETS,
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
    {
        schema: 'archlab-v1',
        module: 'build',
        preset: 'build-gaming',
        scene: {
            'case': 'atx_mid',
            stock: ['psu_450', 'psu_750', 'board_atx_s1_d5', 'cpu_s1_12c', 'cooler_s1_low', 'cooler_s1_tower', 'ram_d5_16',
                'ram_d5_16', 'ssd_m2_1t', 'hdd_2t', 'gpu_pcie_8g', 'gpu_pcie_16g', 'fan_120', 'fan_120'],
        },
        spec: {purpose: 'gaming', budgetMinor: 160000, mustHave: ['wifi'], ports: ['dp']},
        constraints: {mode: 'guided', stepOrder: true},
    },
    {
        schema: 'archlab-v1',
        module: 'build',
        preset: 'build-small',
        scene: {
            'case': 'matx_mini',
            stock: ['board_matx_s1_d4', 'board_atx_s1_d5', 'cpu_s1_6c', 'cooler_s1_low', 'cooler_s1_tower', 'ram_d4_8',
                'ram_d4_8', 'ram_d5_16', 'ssd_sata_500', 'hdd_2t', 'dvd_rw', 'wifi_pcie', 'psu_450'],
        },
        spec: {purpose: 'storage', budgetMinor: 65000, mustHave: ['optical', 'wifi'], ports: ['vga']},
        constraints: {mode: 'free', stepOrder: false},
    },
    {
        schema: 'archlab-v1',
        module: 'build',
        preset: 'build-ports',
        scene: {
            tool: 'ports',
            devices: ['monitor_dp', 'keyboard', 'mouse', 'printer', 'phone', 'network', 'speakers', 'microphone'],
        },
    },
    ...BIOS_PRESETS,
    ...OS_PRESETS,
    ...INSTALL_PRESETS,
    ...REVIEW_PRESETS,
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

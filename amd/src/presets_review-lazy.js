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
 * Ready exercises of finding what is wrong, and project tasks with a lab report. Pure data without Moodle imports.
 *
 * @module     filter_archlab/presets_review-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const archlab = (module, preset, rest) => ({schema: 'archlab-v1', module, preset, ...rest});

// A computer somebody put together; the student changes what is wrong.
const repair = (id, stock, setup, spec) => archlab('build', id, {
    scene: {'case': 'atx_mid', stock, setup},
    spec,
    constraints: {mode: 'free', stepOrder: false},
});

// A project: assemble the computer of a customer and explain the choices.
const project = (id, scene, spec) => archlab('build', id, {
    scene, spec, constraints: {mode: 'guided', stepOrder: true, report: true},
});

/** An office computer with everything in, as the exercises of repair start from it. */
const ASSEMBLED = ['standoffs@standoffs', 'board_atx_s1_d5@board', 'cpu_s1_6c@cpu', 'paste@paste',
    'cooler_s1_tower@cooler', 'ssd_m2_512@m2a', 'cable_front@front'];

/** Commands that leave two users and a group on the OS-W 10 of the office computer, with ana left out of the group. */
const GROUP = ['boot disk', 'group add teachers', 'account add peter admin Peter12345!', 'account add ana standard Ana12345!',
    'member add peter teachers', 'account disable ana'];

export default [
    repair('build-fix-budget',
        ['psu_750', 'board_atx_s1_d5', 'cpu_s1_6c', 'cooler_s1_tower', 'ram_d5_16', 'ram_d5_16', 'ssd_m2_512',
            'gpu_pcie_16g'],
        [...ASSEMBLED, 'psu_750@psu', 'cable_atx24@atx24', 'cable_cpu8@cpu8', 'ram_d5_16@a2', 'ram_d5_16@b2',
            'gpu_pcie_16g@pcie16', 'cable_pcie8@gpupower1',
            'cable_pcie8@gpupower2'],
        {purpose: 'office', budgetMinor: 75000, mustHave: ['wifi'], ports: ['hdmi']}),
    repair('build-fix-faults',
        ['psu_550', 'board_atx_s1_d5', 'cpu_s1_6c', 'cooler_s1_tower', 'ram_d5_16', 'ram_d5_16', 'ssd_m2_512', 'hdd_2t'],
        [...ASSEMBLED, 'psu_550@psu', 'cable_atx24@atx24', 'cable_cpu8@cpu8', 'ram_d5_16@a1', 'ram_d5_16@a2', 'hdd_2t@bay35'],
        {purpose: 'office'}),
    archlab('install', 'install-fix-group', {
        scene: {computer: 'office', setup: GROUP},
        spec: {checks: ['member osw_10 ana teachers', 'userenabled osw_10 ana', 'member osw_10 peter teachers']},
    }),
    archlab('install', 'install-fix-disk', {
        scene: {computer: 'office', setup: ['boot disk', 'create d2 100 fat32 copy']},
        spec: {checks: ['haspart d2 ntfs 500', 'mounted osw_10 copy E:', 'kept data']},
    }),
    archlab('bios', 'bios-fix-boot', {
        scene: {tool: 'setup', machine: {bootable: ['disk', 'usb'], unsigned: ['usb']},
            settings: {boot: ['usb', 'disk', 'optical', 'network']}},
        spec: {set: {secureBoot: true}, bootFirst: 'disk', bootsFrom: 'disk'},
    }),
    project('project-office',
        {'case': 'atx_mid', stock: ['psu_450', 'psu_750', 'board_atx_s1_d5', 'board_matx_s1_d4', 'cpu_s1_6c', 'cpu_s1_12c',
            'cooler_s1_low', 'cooler_s1_tower', 'ram_d4_8', 'ram_d4_8', 'ram_d5_16', 'ram_d5_16', 'ssd_m2_512', 'ssd_m2_1t',
            'hdd_2t', 'gpu_pcie_8g']},
        {purpose: 'office', budgetMinor: 90000, mustHave: ['wifi'], ports: ['hdmi', 'usb_c']}),
    project('project-storage',
        {'case': 'matx_mini', stock: ['psu_450', 'psu_550', 'board_matx_s1_d4', 'cpu_s1_6c', 'cooler_s1_low',
            'cooler_s1_tower', 'ram_d4_8', 'ram_d4_8', 'ram_d5_16', 'ssd_sata_500', 'ssd_m2_512', 'hdd_2t', 'hdd_2t',
            'dvd_rw', 'wifi_pcie']},
        {purpose: 'storage', budgetMinor: 70000, mustHave: ['optical', 'wifi'], ports: ['vga']}),
];

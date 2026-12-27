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
 * Ready exercises of the BIOS setup and of finding faults. Pure data without Moodle imports.
 *
 * @module     filter_archlab/presets_bios-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const setup = (id, scene, spec, practice = false) => ({
    schema: 'archlab-v1', module: 'bios', preset: id, scene: {tool: 'setup', ...scene}, spec, constraints: {practice},
});

const fault = (id, name) => ({
    schema: 'archlab-v1', module: 'bios', preset: id, scene: {tool: 'diagnose', fault: name}, spec: {maxSteps: 3},
});

export default [
    setup('bios-virtualization', {machine: {bootable: ['disk']}}, {set: {virtualization: true}}),
    setup('bios-install-usb', {
        machine: {bootable: ['disk', 'usb'], unsigned: ['usb']},
        settings: {secureBoot: true},
    }, {bootFirst: 'usb', bootsFrom: 'usb'}),
    setup('bios-clock-password', {machine: {bootable: ['disk']}}, {set: {date: '2026-09-01', time: '14:30', password: true}}),
    setup('bios-overclock', {machine: {bootable: ['disk']}}, {set: {overclock: 20}, stable: true}),
    setup('bios-sandbox', {machine: {bootable: ['disk', 'usb', 'optical'], unsigned: ['usb']}}, {}, true),
    fault('fault-nopower', 'psu_dead'),
    fault('fault-noimage', 'ram_bad'),
    fault('fault-restarts', 'psu_weak'),
    fault('fault-clicking', 'disk_failing'),
    fault('fault-nodisk', 'disk_cable'),
    fault('fault-date', 'battery_dead'),
];

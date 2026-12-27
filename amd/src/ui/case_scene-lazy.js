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
 * The inside of the case as a parametric SVG: one rectangle for every place a thing can go to. Every place is a button
 * that works with the pointer, a finger and the keyboard.
 *
 * @module     filter_archlab/ui/case_scene-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const NS = 'http://www.w3.org/2000/svg';

// Place: x, y, width, height and the short mark written in it.
const PLACES = {
    'standoffs': [30, 392, 130, 32, '○ ○ ○'],
    'board': [30, 28, 450, 28, 'MB'],
    'fanrear': [36, 66, 62, 62, 'FAN'],
    'cpu8': [112, 66, 64, 30, '8P'],
    'cpu': [190, 66, 84, 84, 'CPU'],
    'paste': [286, 66, 52, 38, 'TP'],
    'cooler': [286, 112, 52, 38, 'HS'],
    'a1': [352, 66, 24, 128, 'A1'],
    'a2': [382, 66, 24, 128, 'A2'],
    'b1': [412, 66, 24, 128, 'B1'],
    'b2': [442, 66, 24, 128, 'B2'],
    'atx24': [408, 206, 62, 30, '24P'],
    'm2a': [150, 170, 140, 22, 'M.2 · 1'],
    'm2b': [150, 198, 140, 22, 'M.2 · 2'],
    'pcie16': [60, 244, 300, 30, 'PCIe x16'],
    'pcie1a': [60, 284, 130, 22, 'PCIe x1'],
    'pcie1b': [200, 284, 130, 22, 'PCIe x1'],
    'gpupower1': [370, 244, 46, 30, 'G1'],
    'gpupower2': [422, 244, 46, 30, 'G2'],
    'front': [370, 340, 98, 30, 'F-PANEL'],
    'fanfront': [504, 300, 62, 62, 'FAN'],
    'bay525': [492, 28, 138, 40, '5.25"'],
    'data_bay525': [492, 72, 66, 22, 'D'],
    'power_bay525': [564, 72, 66, 22, 'P'],
    'bay35': [492, 108, 138, 40, '3.5"'],
    'data_bay35': [492, 152, 66, 22, 'D'],
    'power_bay35': [564, 152, 66, 22, 'P'],
    'bay25': [492, 188, 138, 36, '2.5"'],
    'data_bay25': [492, 228, 66, 22, 'D'],
    'power_bay25': [564, 228, 66, 22, 'P'],
    'psu': [200, 392, 200, 56, 'PSU'],
};

const make = (name, attributes, parent) => {
    const node = document.createElementNS(NS, name);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    parent.appendChild(node);
    return node;
};

/**
 * Draw the case into a host element.
 *
 * @param {HTMLElement} host
 * @param {string} label name of the whole picture
 * @param {boolean} readonly
 * @returns {Function} update(name) where name(slot) gives {text, filled} for a place
 */
export const draw = (host, label, readonly) => {
    host.textContent = '';
    const svg = make('svg', {'viewBox': '0 0 640 460', 'class': 'filter-archlab-case', 'role': 'group',
        'aria-label': label}, host);
    make('rect', {x: 4, y: 4, width: 632, height: 452, rx: 10, 'class': 'filter-archlab-shell'}, svg);
    make('rect', {x: 22, y: 20, width: 464, height: 362, rx: 4, 'class': 'filter-archlab-pcb'}, svg);

    const places = Object.entries(PLACES).map(([slot, [x, y, width, height, mark]]) => {
        const group = make('g', {'class': 'filter-archlab-slot', 'data-slot': slot}, svg);
        if (!readonly) {
            group.setAttribute('role', 'button');
            group.setAttribute('tabindex', '0');
        } else {
            group.setAttribute('role', 'img');
        }
        const title = make('title', {}, group);
        make('rect', {x, y, width, height, rx: 3}, group);
        const text = make('text', {x: x + width / 2, y: y + height / 2, 'text-anchor': 'middle',
            'dominant-baseline': 'central'}, group);
        return {slot, group, title, text, mark};
    });

    return (name) => places.forEach(({slot, group, title, text, mark}) => {
        const place = name(slot);
        title.textContent = place.text;
        group.setAttribute('aria-label', place.text);
        group.classList.toggle('filter-archlab-filled', place.filled);
        text.textContent = place.filled ? `✓ ${mark}` : mark;
    });
};

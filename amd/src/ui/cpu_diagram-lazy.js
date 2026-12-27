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
 * The Von Neumann model as SVG: processor, memory, input and output, and the three buses.
 *
 * @module     filter_archlab/ui/cpu_diagram-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const NS = 'http://www.w3.org/2000/svg';

const REGISTERS = ['PC', 'IR', 'MAR', 'MDR', 'A', 'B', 'SP'];

/**
 * An SVG element.
 *
 * @param {Element} parent
 * @param {string} name
 * @param {Object} attributes
 * @param {string} [text]
 * @returns {Element}
 */
const add = (parent, name, attributes, text) => {
    const element = document.createElementNS(NS, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== undefined) {
        element.textContent = text;
    }
    parent.appendChild(element);
    return element;
};

const box = (parent, x, y, width, height, title) => {
    add(parent, 'rect', {x, y, width, height, rx: 6, 'class': 'filter-archlab-box'});
    add(parent, 'text', {x: x + width / 2, y: y + 16, 'class': 'filter-archlab-boxtitle'}, title);
};

const hex = (value) => `0x${value.toString(16).toUpperCase().padStart(2, '0')}`;

/**
 * Draw the diagram into a host element.
 *
 * @param {HTMLElement} host
 * @param {Object} labels cpu, cu, alu, memory, io, address, data, control
 * @returns {Function} update(machine, operation)
 */
export const draw = (host, labels) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 560 300');
    svg.setAttribute('class', 'filter-archlab-diagram');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${labels.cpu}, ${labels.memory}, ${labels.io}`);

    box(svg, 8, 8, 300, 220, labels.cpu);
    box(svg, 400, 8, 152, 150, labels.memory);
    box(svg, 400, 170, 152, 58, labels.io);
    box(svg, 20, 34, 130, 60, labels.cu);
    box(svg, 20, 104, 130, 112, labels.alu);

    const values = {};
    REGISTERS.forEach((name, i) => {
        const y = 36 + i * 26;
        const group = add(svg, 'g', {'class': 'filter-archlab-register'});
        add(group, 'rect', {x: 170, y, width: 126, height: 22, rx: 4});
        add(group, 'text', {x: 178, y: y + 15}, name);
        values[name] = {group, text: add(group, 'text', {x: 288, y: y + 15, 'class': 'filter-archlab-value'}, '0')};
    });
    const flags = add(svg, 'text', {x: 85, y: 160, 'class': 'filter-archlab-flags'});
    const unit = add(svg, 'text', {x: 85, y: 70, 'class': 'filter-archlab-flags'});
    const cell = add(svg, 'text', {x: 476, y: 90, 'class': 'filter-archlab-flags'});

    const buses = {};
    [['address', 244], ['data', 264], ['control', 284]].forEach(([name, y]) => {
        const group = add(svg, 'g', {'class': 'filter-archlab-bus'});
        add(group, 'path', {d: `M 150 228 V ${y} H 476 V 228 M 476 ${y} H 392 V 83 H 400`, fill: 'none'});
        add(group, 'text', {x: 12, y: y + 4}, labels[name]);
        buses[name] = group;
    });
    host.replaceChildren(svg);

    return (machine, operation) => {
        const registers = {PC: machine.pc, IR: machine.ir, MAR: machine.mar, MDR: machine.mdr, A: machine.a,
            B: machine.b, SP: machine.sp};
        const used = operation ? operation.text : '';
        REGISTERS.forEach((name) => {
            values[name].text.textContent = hex(registers[name]);
            values[name].group.classList.toggle('active', new RegExp(`(^|[^A-Z])${name}([^A-Z]|$)`).test(used));
        });
        const {z, n, c, v, i} = machine.flags;
        flags.textContent = `Z${z} N${n} C${c} V${v} I${i}`;
        unit.textContent = operation ? operation.text : '';
        cell.textContent = `M[${hex(machine.mar)}] = ${hex(machine.memory[machine.mar])}`;
        Object.entries(buses).forEach(([name, group]) => group.classList.toggle('active', !!operation && operation.bus === name));
    };
};

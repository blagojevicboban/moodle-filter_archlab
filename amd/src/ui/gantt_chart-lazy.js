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
 * Parametric SVG Gantt chart for process scheduling slices.
 *
 * @module     filter_archlab/ui/gantt_chart-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const NS = 'http://www.w3.org/2000/svg';
const PALETTE = ['#0f6cbf', '#2e7d32', '#b45f00', '#7b1fa2', '#00838f', '#c62828', '#455a64', '#ad1457'];

const svgEl = (tag, attrs = {}, text = null) => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    if (text !== null) {
        el.textContent = text;
    }
    return el;
};

/**
 * Render a horizontal SVG Gantt chart of scheduling slices.
 *
 * @param {Array<{id: string, start: number, end: number}>} slices
 * @param {string} label accessible chart title
 * @returns {HTMLElement}
 */
export const renderGantt = (slices, label) => {
    const wrap = document.createElement('div');
    wrap.className = 'filter-archlab-gantt';
    const total = Math.max(1, ...slices.map((s) => s.end));
    const padX = 16;
    const width = 640;
    const inner = width - padX * 2;
    const barY = 12;
    const barH = 34;
    const height = 74;

    const svg = svgEl('svg', {
        viewBox: `0 0 ${width} ${height}`,
        role: 'img',
        'aria-label': label,
        "class": 'filter-archlab-gantt-svg',
    });

    const colors = new Map();
    let ci = 0;
    const colorOf = (id) => {
        if (!id) {
            return 'none';
        }
        if (!colors.has(id)) {
            colors.set(id, PALETTE[ci % PALETTE.length]);
            ci++;
        }
        return colors.get(id);
    };

    const ticks = new Set([0]);
    slices.forEach((s) => {
        const x = padX + (s.start / total) * inner;
        const w = Math.max(2, ((s.end - s.start) / total) * inner);
        const idle = !s.id;
        svg.append(svgEl('rect', {
            x: x.toFixed(1),
            y: barY,
            width: w.toFixed(1),
            height: barH,
            rx: 3,
            fill: colorOf(s.id),
            "class": idle ? 'filter-archlab-gantt-idle' : 'filter-archlab-gantt-bar',
        }));
        if (w >= 20) {
            svg.append(svgEl('text', {
                x: (x + w / 2).toFixed(1),
                y: barY + barH / 2 + 4,
                'text-anchor': 'middle',
                "class": idle ? 'filter-archlab-gantt-idlelabel' : 'filter-archlab-gantt-label',
            }, idle ? '-' : s.id));
        }
        ticks.add(s.end);
    });

    const sortedTicks = [...ticks].sort((a, b) => a - b);
    let lastX = -100;
    sortedTicks.forEach((t, idx) => {
        const x = padX + (t / total) * inner;
        svg.append(svgEl('line', {
            x1: x.toFixed(1), y1: barY + barH, x2: x.toFixed(1), y2: barY + barH + 5,
            "class": 'filter-archlab-gantt-tick',
        }));
        if (x - lastX >= 22 || idx === sortedTicks.length - 1) {
            svg.append(svgEl('text', {
                x: x.toFixed(1),
                y: barY + barH + 19,
                'text-anchor': 'middle',
                "class": 'filter-archlab-gantt-time',
            }, String(t)));
            lastX = x;
        }
    });

    wrap.append(svg);
    return wrap;
};

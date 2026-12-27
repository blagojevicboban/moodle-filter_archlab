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
 * How many processor cycles the three ways of data transfer take (docs/SEMANTICS.md, section 5).
 *
 * @module     filter_archlab/engine/transfer-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const METHODS = ['programmed', 'interrupt', 'dma'];

/**
 * The cost of a transfer in which the device has a new byte every `period` cycles.
 *
 * @param {{bytes: number, period: number, isr: number, setup: number}} p
 * @returns {Array<{method: string, total: number, busy: number, free: number, percent: number}>}
 */
export const transferCost = ({bytes, period, isr, setup}) => {
    // The last byte is ready after this many cycles.
    const arrival = bytes * period;
    const result = (method, total, busy) => ({
        method, total, busy, free: total - busy, percent: Math.floor((busy * 100 + Math.floor(total / 2)) / total),
    });
    // Handling a byte takes at least as long as the handler, so a fast device waits for the processor.
    const handled = bytes * Math.max(period, isr) + (period >= isr ? isr : period);
    return [
        result('programmed', arrival + 1, arrival + 1),
        result('interrupt', handled, bytes * isr),
        // Setting up, one stolen cycle per byte, and one interrupt at the end.
        result('dma', setup + arrival + isr, setup + bytes + isr),
    ];
};

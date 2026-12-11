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
 * Small pure texts of the views, tested in Node.
 *
 * @module     filter_archlab/describe
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The release in which a module that is still shown read only becomes interactive. */
export const MODULE_RELEASE = {
    bios: '0.5', memory: '0.6', processes: '0.6', files: '0.6', install: '0.7',
};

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

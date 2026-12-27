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
 * Strings of filter_archlab as a lookup.
 *
 * @module     filter_archlab/strings-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';

/**
 * Fetch strings and return a lookup that fills {$a}.
 *
 * @param {string[]} keys
 * @returns {Promise<Function>} str(key, a)
 */
export const loadStrings = async(keys) => {
    const values = await getStrings(keys.map((key) => ({key, component: key === 'decsep' ? 'langconfig' : 'filter_archlab'})));
    const map = new Map(keys.map((key, i) => [key, values[i]]));
    return (key, a) => {
        const value = map.has(key) ? map.get(key) : key;
        return a === undefined ? value : value.split('{$a}').join(String(a));
    };
};

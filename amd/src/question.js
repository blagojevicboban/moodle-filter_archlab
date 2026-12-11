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
 * The assembly workspace inside a question of qtype_archlab: what is put in is kept in a field of the quiz form.
 *
 * @module     filter_archlab/question
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Notification from 'core/notification';
import {getString} from 'core/str';
import {parseConfig} from './schema';
import {mount} from './modules/build';

/**
 * Start the workspace of one question.
 *
 * @param {string} id of the element with data-config; it holds the input with the answer
 */
export const init = (id) => {
    const root = document.getElementById(id);
    const {config} = parseConfig(root?.getAttribute('data-config'));
    if (!config) {
        return;
    }
    const host = root.querySelector('[data-region="workspace"]');
    const input = root.querySelector('input');
    getString('type_build', 'qtype_archlab')
        .then((title) => mount(host, config, title, {input, readonly: input.readOnly}))
        .catch(Notification.exception);
};

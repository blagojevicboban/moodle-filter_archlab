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
 * Thin entry point for ArchLab question workspaces: loads the question module lazily on demand.
 *
 * @module     filter_archlab/question
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Notification from 'core/notification';

/**
 * Start the workspace of one question.
 *
 * @param {string} id of the element with data-config; it holds the input with the answer
 * @param {string} [type] the check of the question: build, bios_state, fault_id or machine_state
 */
export const init = (id, type = 'build') => {
    import('filter_archlab/question-lazy').then((mod) => {
        mod.init(id, type);
        return null;
    }).catch(Notification.exception);
};

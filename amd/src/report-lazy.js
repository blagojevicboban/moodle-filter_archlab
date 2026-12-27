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
 * The report of a lab exercise: what was done, what it amounts to and the student's explanation, on one page that can
 * be printed or saved as PDF.
 *
 * @module     filter_archlab/report-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const element_ = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) {
        node.textContent = text;
    }
    return node;
};

const button_ = (className, text) => {
    const node = element_('button', className, text);
    node.type = 'button';
    return node;
};

/**
 * Show the report over the page; Escape or Close ends it.
 *
 * @param {Object} args
 * @param {string} args.title of the exercise
 * @param {HTMLElement} args.workspace what was done is copied from it, without its controls
 * @param {string[]} args.lines settings and verdict as text
 * @param {string} args.note the explanation of the student
 * @param {Object} args.labels note, print, close
 * @param {HTMLElement} args.back gets the focus again
 */
export const showReport = ({title, workspace, lines, note, labels, back}) => {
    const overlay = element_('div', 'filter-archlab-report');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', title);
    const head = element_('div', 'filter-archlab-reporthead');
    const print = button_('btn btn-primary btn-sm', labels.print);
    const close = button_('btn btn-secondary btn-sm', labels.close);
    head.append(print, close);

    const copy = workspace.cloneNode(true);
    // What only serves to change things (data-editor) has no place on the page of the report.
    copy.querySelectorAll('button, select, input, textarea, [data-editor], [role="tablist"], [data-region="status"]')
        .forEach((node) => node.remove());
    copy.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    copy.querySelectorAll('[tabindex]').forEach((node) => node.removeAttribute('tabindex'));

    const result = element_('ul', 'filter-archlab-result');
    lines.forEach((line) => result.appendChild(element_('li', '', line)));
    overlay.append(head, element_('h2', '', title), element_('p', '', new Date().toLocaleDateString()), copy, result,
        element_('h3', '', labels.note), element_('p', 'filter-archlab-reportnote', note));
    document.body.append(overlay);
    document.body.classList.add('filter-archlab-printing');

    const end = () => {
        overlay.remove();
        document.body.classList.remove('filter-archlab-printing');
        document.removeEventListener('keydown', onKey, true);
        back.focus();
    };
    const onKey = (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            end();
        }
    };
    print.addEventListener('click', () => window.print());
    close.addEventListener('click', end);
    document.addEventListener('keydown', onKey, true);
    print.focus();
};

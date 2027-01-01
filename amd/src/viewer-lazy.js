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
 * Viewer of ArchLab exercises: finds the embedded scenarios and builds them, loading each module on demand.
 *
 * An embed has data-config (a scenario in JSON) or data-preset (a ready exercise).
 *
 * @module     filter_archlab/viewer-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString} from 'core/str';
import {parseConfig} from './schema-lazy';
import {open} from './workshell-lazy';
import {presetById, presetStringKey} from './presets-lazy';

const component = 'filter_archlab';

/** The page's context and what the reader may do: share a copy, see the class, broadcast, follow. */
let work = {contextid: 0, share: false, view: false, broadcast: false, follow: false};

/**
 * Load the mount function for a single interactive module on demand.
 *
 * @param {string} name module name
 * @returns {Promise<Function|null>}
 */
export const loadMount = async(name) => {
    switch (name) {
        case 'numbers':
            return (await import('filter_archlab/modules/numbers-lazy')).mount;
        case 'cpu':
            return (await import('filter_archlab/modules/cpu-lazy')).mount;
        case 'build':
            return (await import('filter_archlab/modules/build-lazy')).mount;
        case 'bios':
            return (await import('filter_archlab/modules/bios-lazy')).mount;
        case 'memory':
            return (await import('filter_archlab/modules/memory-lazy')).mount;
        case 'processes':
            return (await import('filter_archlab/modules/processes-lazy')).mount;
        case 'files':
            return (await import('filter_archlab/modules/files-lazy')).mount;
        case 'install':
            return (await import('filter_archlab/modules/install-lazy')).mount;
        default:
            return null;
    }
};

/**
 * The title of a scenario: its own, the name of its preset, or the name of its module.
 *
 * @param {Object} config
 * @returns {Promise<string>}
 */
const titleOf = async(config) => {
    if (config.meta && config.meta.title) {
        return config.meta.title;
    }
    return config.preset && presetById(config.preset)
        ? getString(presetStringKey(config.preset), component)
        : getString(`module_${config.module}`, component);
};

/**
 * The scenario of an embed.
 *
 * @param {HTMLElement} element
 * @returns {{config: Object|null, errors: string[]}}
 */
const readEmbed = (element) => {
    const raw = element.getAttribute('data-config');
    if (raw !== null) {
        return parseConfig(raw);
    }
    const config = presetById(element.getAttribute('data-preset'));
    return {config, errors: config ? [] : ['preset']};
};

let tutorConfig = null;

/**
 * Mount the optional Lab Tutor character (local_labtutor) beside an ArchLab exercise.
 *
 * @param {HTMLElement} element
 * @param {Object} config
 * @param {string} title
 */
const addTutor = async(element, config, title) => {
    if (!tutorConfig || element.closest('.que')) {
        return;
    }
    const before = element.previousElementSibling;
    const prev = before && /^(P|H[1-6]|DIV)$/.test(before.tagName) && !before.querySelector('[data-archlab]')
        ? before.textContent.trim().slice(0, 1200) : '';
    const task = [title, prev].filter(Boolean).join('\n').slice(0, 1500);
    try {
        const {mount: mountTutor} = await import('local_labtutor/avatar');
        await mountTutor(element, {
            contextid: tutorConfig.contextid,
            kind: 'archlab',
            name: tutorConfig.name,
            ai: tutorConfig.ai,
            openquiz: tutorConfig.openquiz || '',
            speech: Boolean(tutorConfig.speech),
            speechlang: tutorConfig.speechlang || '',
            lang: () => config.module || 'Computer Architecture / OS',
            getTask: () => task,
            getWork: () => element.textContent.replace(/\s+/g, ' ').trim().slice(0, 4000),
            getProblem: () => {
                const err = element.querySelector('.alert-danger, .archlab-error, [role="alert"]');
                return err ? err.textContent.trim().slice(0, 1000) : '';
            },
            getOutcome: () => (element.querySelector('.alert-danger, .archlab-error') ? 'error' : ''),
        });
    } catch (e) {
        // Optional companion plugin: without local_labtutor the exercise works as before.
    }
};

/**
 * Show one embedded exercise.
 *
 * @param {HTMLElement} element
 * @param {number} index place of the exercise on the page
 */
const show = async(element, index) => {
    element.setAttribute('data-archlab-ready', '1');
    const {config, errors} = readEmbed(element);
    const mount = config ? await loadMount(config.module) : null;
    if (config && mount) {
        const title = await titleOf(config);
        await open({element, config, title, mount, index, work});
        addTutor(element, config, title);
        return;
    }
    const data = {
        title: await getString('pluginname', component),
        error: await getString('error_config', component, errors.join(', ')),
    };
    const {html, js} = await Templates.renderForPromise('filter_archlab/preview', data);
    await Templates.replaceNodeContents(element, html, js);
};

/**
 * Show every embedded exercise of the page that is not shown yet.
 *
 * @param {?Object} [settings] contextid, share, view, broadcast, follow (classes/text_filter.php)
 * @param {?Object} [tutor] Lab Tutor config (local_labtutor), null when off
 */
export const init = (settings = null, tutor = null) => {
    work = {...work, ...(settings || {})};
    tutorConfig = tutor || null;
    document.querySelectorAll('[data-archlab]').forEach((element, index) => {
        if (element.hasAttribute('data-archlab-ready')) {
            return;
        }
        show(element, index).catch((error) => {
            element.removeAttribute('data-archlab-ready');
            Notification.exception(error);
        });
    });
};

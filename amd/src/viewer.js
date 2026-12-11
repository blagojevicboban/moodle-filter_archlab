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
 * Viewer of ArchLab exercises: finds the embedded scenarios and builds them.
 *
 * An embed has data-config (a scenario in JSON) or data-preset (a ready exercise).
 *
 * @module     filter_archlab/viewer
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString} from 'core/str';
import {parseConfig} from './schema';
import {open} from './workshell';
import {presetById, presetStringKey} from './presets';
import {mount as mountNumbers} from './modules/numbers';
import {mount as mountBuild} from './modules/build';
import {mount as mountCpu} from './modules/cpu';
import {mount as mountBios} from './modules/bios';
import {mount as mountMemory} from './modules/memory';
import {mount as mountProcesses} from './modules/processes';
import {mount as mountFiles} from './modules/files';
import {mount as mountInstall} from './modules/install';

const component = 'filter_archlab';

/** The page's context and what the reader may do: share a copy, see the class, broadcast, follow. */
let work = {contextid: 0, share: false, view: false, broadcast: false, follow: false};

/** The interactive modules. */
const MOUNT = {numbers: mountNumbers, cpu: mountCpu, build: mountBuild, bios: mountBios, memory: mountMemory,
    processes: mountProcesses, files: mountFiles, install: mountInstall};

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

/**
 * Show one embedded exercise.
 *
 * @param {HTMLElement} element
 * @param {number} index place of the exercise on the page
 */
const show = async(element, index) => {
    element.setAttribute('data-archlab-ready', '1');
    const {config, errors} = readEmbed(element);
    if (config && MOUNT[config.module]) {
        await open({element, config, title: await titleOf(config), mount: MOUNT[config.module], index, work});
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
 */
export const init = (settings = null) => {
    work = {...work, ...(settings || {})};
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

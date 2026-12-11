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
 * Viewer of ArchLab exercises: finds the embedded scenarios and builds them. A module that is not interactive yet
 * is shown read only.
 *
 * An embed has data-config (a scenario in JSON) or data-preset (a ready exercise).
 *
 * @module     filter_archlab/viewer
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString, getStrings} from 'core/str';
import {parseConfig} from './schema';
import {presetById, presetStringKey} from './presets';
import {sections, MODULE_RELEASE} from './describe';
import {mount as mountNumbers} from './modules/numbers';
import {mount as mountCpu} from './modules/cpu';

const component = 'filter_archlab';

/** The interactive modules. */
const MOUNT = {numbers: mountNumbers, cpu: mountCpu};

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
 * The template context of a valid scenario.
 *
 * @param {Object} config
 * @returns {Promise<Object>}
 */
const context = async(config) => {
    const list = sections(config, await getString('decsep', 'langconfig'));
    const keys = new Set([`module_${config.module}`]);
    list.forEach((section) => {
        keys.add(section.heading);
        section.rows.forEach((row) => {
            keys.add(row.label);
            if (row.key) {
                keys.add(row.key);
            }
        });
    });
    const names = [...keys];
    const values = await getStrings(names.map((key) => ({key, component})));
    const str = {};
    names.forEach((key, i) => {
        str[key] = values[i];
    });
    const moduleName = str[`module_${config.module}`];
    return {
        title: await titleOf(config),
        modulename: moduleName,
        sections: list.map((section) => ({
            heading: str[section.heading],
            rows: section.rows.map((row) => ({label: str[row.label], value: row.key ? str[row.key] : row.text})),
        })),
        notice: await getString('notyet', component, MODULE_RELEASE[config.module]),
    };
};

/**
 * Show one embedded exercise.
 *
 * @param {HTMLElement} element
 */
const show = async(element) => {
    element.setAttribute('data-archlab-ready', '1');
    const {config, errors} = readEmbed(element);
    if (config && MOUNT[config.module]) {
        await MOUNT[config.module](element, config, await titleOf(config));
        return;
    }
    const data = config ? await context(config) : {
        title: await getString('pluginname', component),
        error: await getString('error_config', component, errors.join(', ')),
    };
    const {html, js} = await Templates.renderForPromise('filter_archlab/preview', data);
    await Templates.replaceNodeContents(element, html, js);
};

/**
 * Show every embedded exercise of the page that is not shown yet.
 */
export const init = () => {
    document.querySelectorAll('[data-archlab]:not([data-archlab-ready])').forEach((element) => {
        show(element).catch((error) => {
            element.removeAttribute('data-archlab-ready');
            Notification.exception(error);
        });
    });
};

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
 * The frame of one exercise around its workspace: theme and whole screen, the reader's own copy (kept in the browser
 * and on the server), the class view, follow the teacher and the lab report.
 *
 * Every workspace is a module with mount(host, config, title, {state, onChange}) that returns {get}; the frame opens it
 * again in a new host to show another state.
 *
 * @module     filter_archlab/workshell-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Ajax from 'core/ajax';
import {loadStrings} from './strings-lazy';
import {fullscreenButton} from './fullscreen-lazy';
import {themeButton} from './theme-lazy';
import {classPanel, loadClassStrings, sharer} from './classwork-lazy';
import {broadcaster, follower} from './live-lazy';
import {newerCopy, parseState, stateText, workKey} from './workstate-lazy';
import {fieldKey, fieldsOf, outcomeOf, statusOf} from './workinfo-lazy';
import {showReport} from './report-lazy';

/** Prefix of the reader's copies in localStorage. */
const STORE = 'filter_archlab';

const KEYS = ['restore', 'fullscreen', 'exitfullscreen', 'toggletheme', 'theme_light', 'theme_dark', 'theme_contrast',
    'report_note', 'report_show', 'report_print', 'report_close', 'check_result', 'inst_history', 'input_tool',
    'input_practice', 'irq_order'];

/** The reader's copies on the server by page context, asked for once. */
const myWork = new Map();

/**
 * Storage of the reader's copy; localStorage may be unavailable (private mode), then nothing is kept.
 *
 * @param {string} key
 * @returns {Object} get, set, remove
 */
const storage = (key) => ({
    get: () => {
        try {
            const saved = JSON.parse(window.localStorage.getItem(key) || 'null');
            const state = saved && parseState(JSON.stringify(saved.state));
            return state ? {state, time: Number(saved.time) || 0} : null;
        } catch (e) {
            return null;
        }
    },
    set: (state) => {
        try {
            window.localStorage.setItem(key, JSON.stringify({state, time: Math.floor(Date.now() / 1000)}));
        } catch (e) {
            // Full or not allowed: the copy is simply not kept.
        }
    },
    remove: () => {
        try {
            window.localStorage.removeItem(key);
        } catch (e) {
            // Not allowed.
        }
    },
});

const loadMyWork = (work) => {
    if (!work.share || !work.contextid) {
        return Promise.resolve(new Map());
    }
    if (!myWork.has(work.contextid)) {
        myWork.set(work.contextid, Ajax.call([{methodname: 'filter_archlab_get_my_work',
            args: {contextid: work.contextid}}])[0]
            .then((result) => new Map(result.copies.map((copy) => [copy.workkey, copy])))
            .catch(() => new Map()));
    }
    return myWork.get(work.contextid);
};

const barButton = (text, action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-outline-secondary btn-sm';
    button.dataset.action = action;
    button.textContent = text;
    return button;
};

/**
 * Open an exercise inside its element.
 *
 * @param {Object} args
 * @param {HTMLElement} args.element the embed
 * @param {Object} args.config a valid scenario
 * @param {string} args.title
 * @param {Function} args.mount of the module of the scenario
 * @param {number} args.index place of the exercise on the page
 * @param {Object} args.work contextid, share, view, broadcast, follow (classes/text_filter.php)
 */
export const open = async({element, config, title, mount, index, work}) => {
    const str = await loadStrings(KEYS);
    const reportable = !!config.constraints?.report;

    const frame = document.createElement('div');
    frame.className = 'filter-archlab-frame';
    const bar = document.createElement('div');
    bar.className = 'filter-archlab-workbar';
    const region = document.createElement('div');
    frame.append(bar, region);
    element.replaceChildren(frame);

    let note = null;
    let reportButton = null;
    let api = null;
    let host = null;
    let queue = Promise.resolve();
    const listeners = [];
    const changed = () => listeners.forEach((listener) => listener());

    // One state at a time: a new host for each, so the listeners of the old workspace go with it.
    const draw = (state) => {
        queue = queue.catch(() => null).then(async() => {
            const next = document.createElement('div');
            region.replaceChildren(next);
            host = next;
            api = await mount(next, config, title, {state, onChange: () => {
                if (next === host) {
                    changed();
                }
            }});
            return api;
        });
        return queue;
    };
    await draw(null);

    if (reportable) {
        const wrap = document.createElement('div');
        wrap.className = 'filter-archlab-reportbox';
        const label = document.createElement('label');
        note = document.createElement('textarea');
        note.id = `filter-archlab-note-${index}`;
        note.className = 'form-control';
        note.rows = 4;
        note.maxLength = 4000;
        label.htmlFor = note.id;
        label.textContent = str('report_note');
        reportButton = barButton(str('report_show'), 'report');
        wrap.append(label, note, reportButton);
        frame.append(wrap);
        note.addEventListener('input', changed);
    }

    const current = () => ({...api.get(), ...(note ? {note: note.value} : {})});
    const original = current();
    const names = {};
    const labels = await loadStrings(Object.keys(original).map(fieldKey));
    Object.keys(original).forEach((name) => {
        names[name] = labels(fieldKey(name));
    });

    const tool = {
        original,
        getState: current,
        setState: async(state) => {
            if (note) {
                note.value = typeof state.note === 'string' ? state.note : '';
            }
            await draw(state);
        },
        setReadOnly: (on) => {
            region.inert = on;
            if (note) {
                note.readOnly = on;
            }
        },
        describe: (state) => fieldsOf(state, original, (name) => names[name] || name),
        status: () => statusOf(config, current()),
    };

    if (reportable) {
        reportButton.addEventListener('click', () => {
            const outcome = outcomeOf(config, current());
            const lines = tool.describe(current()).filter((f) => config.module === 'bios' && f.label === names.answer)
                .map((f) => `${f.label}: ${f.value}`);
            if (outcome) {
                lines.push(str('check_result', `${outcome.right} / ${outcome.total}`));
            }
            showReport({title, workspace: region, lines, note: note.value, back: reportButton,
                labels: {note: str('report_note'), print: str('report_print'), close: str('report_close')}});
        });
    }

    bar.append(
        fullscreenButton({root: frame, label: str('fullscreen'), exitLabel: str('exitfullscreen')}),
        themeButton({root: frame, label: str('toggletheme'),
            names: {'vs': str('theme_light'), 'vs-dark': str('theme_dark'), 'hc-black': str('theme_contrast')}}));

    const key = workKey(index, element.getAttribute('data-config') || element.getAttribute('data-preset'));
    const store = storage(`${STORE}:${window.location.pathname}${window.location.search}:${key}`);
    const server = (await loadMyWork(work)).get(key);
    const saved = newerCopy(store.get(), server ? {state: parseState(server.state), time: server.timemodified} : null);
    if (saved) {
        await tool.setState(saved);
    }
    const send = work.contextid && work.share ? sharer(work.contextid, key, original) : null;
    let following = false;
    // Keep what the workspace shows as the reader's copy: in the browser, and on the server for the class view.
    const keep = () => {
        const state = current();
        if (stateText(state, original)) {
            store.set(state);
        } else {
            store.remove();
        }
        if (send) {
            send(state, tool.status());
        }
    };
    listeners.push(() => {
        if (!following) {
            keep();
        }
    });

    const restore = barButton(str('restore'), 'restore');
    restore.addEventListener('click', async() => {
        await tool.setState(original);
        keep();
    });
    bar.append(restore);
    if (work.contextid && work.view) {
        const cs = await loadClassStrings();
        const toggle = barButton(cs.classwork, 'classwork');
        bar.append(toggle);
        await classPanel(toggle, frame, work.contextid, key, tool);
    }
    if (work.contextid && work.broadcast) {
        await broadcaster({bar, tool, contextid: work.contextid, workkey: key});
    } else if (work.contextid && work.follow) {
        await follower({before: region, tool, contextid: work.contextid, workkey: key, keep,
            setFollowing: (on) => {
                following = on;
                restore.disabled = on;
            }});
    }
};

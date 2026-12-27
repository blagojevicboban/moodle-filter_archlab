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
 * Writes the catalogue of parts and the build vectors that the JavaScript engine and its PHP twin are tested with, here and
 * into qtype_archlab beside this plugin.
 * Run: node --import ./tests/register.mjs tests/fixtures/make-build-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import * as catalog from '../../amd/src/engine/parts-lazy.js';
import {check, refusal, serialize, parse} from '../../amd/src/engine/build-lazy.js';
import {presetById} from '../../amd/src/presets-lazy.js';

// Xorshift32: the same cases on every run.
let state = 2026;
const random = (limit) => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % limit;
};

const cases = [];
const slots = [...catalog.STAGES.flat(), 'nowhere'];
['build-office', 'build-gaming', 'build-small'].forEach((id) => {
    const preset = presetById(id);
    [true, false].forEach((stepOrder) => {
        ['guided', 'free'].forEach((mode) => {
            const config = {...preset, constraints: {mode, stepOrder}};
            for (let run = 0; run < 15; run++) {
                // Many random tries; what is accepted stays, so that the later checks are reached.
                const build = [];
                const refused = [];
                const length = 20 + random(400);
                for (let i = 0; i < length; i++) {
                    const ids = [...config.scene.stock, ...Object.keys(catalog.SUPPLIES)];
                    const part = ids[random(ids.length)];
                    const fits = catalog.PARTS[part] ? catalog.SLOTS[catalog.PARTS[part].type] : catalog.SUPPLIES[part];
                    const slot = random(10) ? fits[random(fits.length)] : slots[random(slots.length)];
                    const entry = {part, slot, turn: random(12) ? 0 : 1};
                    const reason = refusal(config, build, entry);
                    if (!reason) {
                        build.push(entry);
                    } else if (refused.length < 4 && !random(6)) {
                        refused.push({after: build.length, entry: serialize([entry]), reason});
                    }
                }
                cases.push({name: `${id} ${mode} ${stepOrder} ${run}`, config, build: serialize(build), refused,
                    result: check(config, parse(serialize(build)))});
            }
        });
    });
});

const qtype = new URL('../../../moodle-qtype_archlab/', import.meta.url);
const vectors = `[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`;
writeFileSync(new URL('build-vectors.json', import.meta.url), vectors);
writeFileSync(new URL('tests/fixtures/build-vectors.json', qtype), vectors);
writeFileSync(new URL('data/catalog.json', qtype), `${JSON.stringify({
    cases: catalog.CASES, parts: catalog.PARTS, supplies: catalog.SUPPLIES, slots: catalog.SLOTS, stages: catalog.STAGES,
    turns: catalog.TURNS, purposes: catalog.PURPOSES, devices: catalog.DEVICES,
}, null, 1)}\n`);
process.stdout.write(`${cases.length} cases\n`);

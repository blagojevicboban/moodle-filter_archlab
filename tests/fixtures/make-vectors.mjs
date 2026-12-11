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
 * Writes u32-vectors.json. The expected values are computed here with BigInt alone, not with the engine under test.
 *
 * Run: node tests/fixtures/make-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';

const wrap = (v, bits = 32) => BigInt.asUintN(bits, BigInt(v));
const signed = (v, bits) => BigInt.asIntN(bits, BigInt(v));

const flags = (result, bits, carry, overflow) => ({
    result: Number(result),
    carry: carry ? 1 : 0,
    overflow: overflow ? 1 : 0,
    zero: result === 0n ? 1 : 0,
    negative: signed(result, bits) < 0n ? 1 : 0,
});

const binary = {
    add: (a, b) => wrap(wrap(a) + wrap(b)),
    sub: (a, b) => wrap(wrap(a) - wrap(b)),
    mul: (a, b) => wrap(wrap(a) * wrap(b)),
    div: (a, b) => wrap(a) / wrap(b),
    rem: (a, b) => wrap(a) % wrap(b),
    and: (a, b) => wrap(a) & wrap(b),
    or: (a, b) => wrap(a) | wrap(b),
    xor: (a, b) => wrap(a) ^ wrap(b),
};

const values = [0, 1, 2, 7, 127, 128, 255, 256, 32767, 32768, 65535, 65536, 2147483647, 2147483648, 4294967295,
    4294967296, -1, -128, -2147483648, 123456789];
// A fixed pseudo-random tail (xorshift32), so that the file is the same on every run.
let state = 2463534242n;
for (let i = 0; i < 6; i++) {
    state = wrap(state ^ (state << 13n));
    state = wrap(state ^ (state >> 17n));
    state = wrap(state ^ (state << 5n));
    values.push(Number(state));
}

const cases = [];
const push = (op, args, expect) => cases.push({op, args, expect});

values.forEach((a, i) => {
    [values[(i + 3) % values.length], values[(i * 7 + 11) % values.length], 4294967295].forEach((b) => {
        Object.entries(binary).forEach(([op, fn]) => {
            if ((op === 'div' || op === 'rem') && wrap(b) === 0n) {
                return;
            }
            push(op, [a, b], Number(fn(a, b)));
        });
    });
    push('u32', [a], Number(wrap(a)));
    push('not', [a], Number(wrap(~wrap(a))));
    [0, 1, 7, 31, 32, 40].forEach((n) => {
        push('shl', [a, n], Number(wrap(wrap(a) << BigInt(n))));
        push('shr', [a, n], Number(wrap(a) >> BigInt(n)));
    });
    [1, 4, 8, 16, 32].forEach((bits) => {
        push('truncate', [a, bits], Number(wrap(a, bits)));
        push('toSigned', [a, bits], Number(signed(a, bits)));
        [0, 1, 3, 33].forEach((n) => push('sar', [a, n, bits], Number(wrap(signed(a, bits) >> BigInt(n), bits))));
        const b = values[(i + 5) % values.length];
        [0, 1].forEach((c) => {
            const sum = wrap(a, bits) + wrap(b, bits) + BigInt(c);
            const ssum = signed(a, bits) + signed(b, bits) + BigInt(c);
            push('addFlags', [a, b, bits, c], flags(wrap(sum, bits), bits, sum !== wrap(sum, bits), ssum !== signed(ssum, bits)));
            const diff = wrap(a, bits) - wrap(b, bits) - BigInt(c);
            const sdiff = signed(a, bits) - signed(b, bits) - BigInt(c);
            push('subFlags', [a, b, bits, c], flags(wrap(diff, bits), bits, diff < 0n, sdiff !== signed(sdiff, bits)));
        });
    });
});

writeFileSync(new URL('u32-vectors.json', import.meta.url), `[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
process.stdout.write(`${cases.length} cases\n`);

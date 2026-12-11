# ArchLab semantics (draft)

The single source of truth for what the engines do. The JavaScript engine (`filter_archlab`) and its PHP twin
(`qtype_archlab`) must behave as written here; the vector files in `tests/fixtures` check them. A section marked *not
specified yet* is written in the phase that implements it, before the code.

## 1. General rules

- Simulation is deterministic: no `Date.now()`, no `Math.random()`. Randomness comes from `xorshift32` with the seed of
  the exercise (added with its first user).
- All numbers are integers. There is no floating point in an engine. Money is a whole number of the smallest unit.

## 2. Unsigned 32-bit arithmetic (`engine/u32`)

- Every operand is first reduced modulo 2^32; a negative number is taken as its two's complement.
- `add`, `sub`, `mul` give the lowest 32 bits of the exact result.
- `div` rounds down, `rem` is the matching remainder. A zero divisor is an error.
- `shl`, `shr` by 32 or more give 0. A negative count is an error.
- A *width* is 1 to 32 bits. `truncate` keeps the lowest bits, `toSigned` reads them as two's complement, `sar` copies
  the sign bit of that width.
- `addFlags` and `subFlags` work in a width and take a carry (borrow) of 0 or 1:
  - `carry`: addition left the width; subtraction needed a borrow.
  - `overflow`: the exact signed result does not fit in the width.
  - `zero`: the result is 0. `negative`: the highest bit of the result is 1.

PHP names the camel-case functions `to_signed`, `add_flags`, `sub_flags`, and `u32` is `u32::of`.

## 3. The `archlab-v1` format

A JSON object of at most 256 KiB (UTF-8) with nesting of at most 32 levels.

| Key | Required | Value |
|---|---|---|
| `schema` | yes | `"archlab-v1"` |
| `module` | yes | `numbers`, `cpu`, `memory`, `build`, `bios`, `processes`, `files`, `install` |
| `preset` | no | id of the ready exercise it came from: `a-z 0-9 -`, 1 to 64 |
| `meta` | no | `title` (up to 200 code points), `seed` (whole number, 0 to 2^32-1) |
| `scene`, `spec`, `constraints` | see below | objects |

No other keys are allowed. `7.0` counts as the whole number 7. `build` and `numbers` have their content checked; the other
modules define theirs in their phase. `numbers` is described in 3.3.

### 3.1 `build`

An *id* is `a-z 0-9 _`, 1 to 64 characters.

| Key | Required | Value |
|---|---|---|
| `scene.case` | yes | id of the case |
| `scene.stock` | yes | 1 to 64 ids of parts; a part listed twice is available twice |
| `spec.purpose` | no | id |
| `spec.budgetMinor` | no | whole number, 0 to 2^32-1 |
| `spec.mustHave`, `spec.ports` | no | up to 32 ids |
| `constraints.mode` | no | `guided` or `free` |
| `constraints.stepOrder` | no | boolean |

Whether an id names a part that exists is checked from phase C, with the catalogue.

### 3.2 Error codes

Both validators report the same codes in the same order: `too_large`, `json`, `not_object`, `too_deep` (each alone),
then `schema`, `module`, `unknown_key`, `preset`, `meta`, `title`, `seed`, `scene`, `spec`, `constraints`, and for
`build`: `scene`, `case`, `stock`, `spec`, `purpose`, `budget`, `musthave`, `ports`, `constraints`, `mode`,
`steporder`.

### 3.3 `numbers`

`scene` is optional. `scene.tool` is one of the tools (default `convert`); only the inputs of that tool are allowed:

| Tool | Inputs |
|---|---|
| `convert` | `value`, `from`, `to` |
| `twos` | `value` (signed decimal), `width` |
| `add` | `a`, `b`, `base`, `width`, `op` (`add`, `sub`) |
| `bitwise` | `a`, `b`, `base`, `width`, `op` (`and`, `or`, `xor`, `not`, `shl`, `shr`; for shifts `b` is a decimal count) |
| `text` | `text` (up to 32 code points) |
| `units` | `value`, `unit`, `to` |

Numbers are given as text (up to 64 characters), bases are 2, 8, 10 or 16, widths 2 to 32, units `B`, `KB`, `MB`,
`GB` (powers of 1000) and `KiB`, `MiB`, `GiB` (powers of 1024). `constraints.practice` hides the steps for the student
to fill in. Error codes: `tool`, `scene`, then `value`, `base`, `unit`, `width`, `op`, `text` in the order of the inputs
`value, a, b, from, to, base, width, op, text, unit`, each once, then `constraints`, `practice`.

### 3.4 The `convert` check

| Mode | Given | Answer |
|---|---|---|
| `base` | `value` in base `from` | the number in base `to` |
| `twos` | `value` signed decimal, `width` | its bits in base `to` (2 or 16), exactly as many digits as the width needs |
| `signed` | `value` bits in base `from` (2 or 16), `width` | the signed decimal number |
| `add`, `sub` | `value`, `value2` in base `from`, `width` | the result in base `to`; with `flags`, also carry and overflow |

A number may be written with spaces, underscores and the prefix of its base (`0b`, `0o`, `0x`); only values are
compared. With flags the mark has three equal parts.

## 4. ARC-8 processor and instruction encoding

*Not specified yet (phase B).* Decided: 8-bit data, 256 bytes of memory, about 24 instructions.

## 5. Interrupts and data transfer

*Not specified yet (phase B).*

## 6. Memory: cache, paging, segmentation

*Not specified yet (phase E).* Decided: on a tie of a replacement rule the lower frame index is chosen.

## 7. Process scheduling

*Not specified yet (phase E).*

## 8. Part compatibility rules

*Not specified yet (phase C).* Decided: one table, each refusal with its reason and source.

## 9. Machine state of the installation

*Not specified yet (phase F).*

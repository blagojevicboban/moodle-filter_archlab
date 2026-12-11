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
| `scene.tool` | no | `assemble` (default) or `ports` |
| `scene.case` | with `assemble` | id of the case |
| `scene.stock` | with `assemble` | 1 to 64 ids of parts; a part listed twice is available twice |
| `scene.devices` | with `ports` | 1 to 10 different devices of the cabling exercise; no `case` or `stock` |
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

### 3.4 `cpu`

`scene.tool` is `run` (default), `irq` or `transfer`. `run` and `irq` take `program` (up to 4000 characters), `timer`
(0 to 255) and `events` (up to 64, each `at` up to 100000 and `device` `key` with a `value` 0 to 255, or `button`);
`transfer` takes `bytes` (1 to 64), `period` (1 to 1000), `isr` (1 to 100) and `setup` (0 to 100).
`constraints.practice` is as in `numbers`. Error codes: `tool`, `scene`, `program`, `events`, `timer`, `bytes`,
`period`, `isr`, `setup`, `constraints`, `practice`.

### 3.5 The `convert` check

| Mode | Given | Answer |
|---|---|---|
| `base` | `value` in base `from` | the number in base `to` |
| `twos` | `value` signed decimal, `width` | its bits in base `to` (2 or 16), exactly as many digits as the width needs |
| `signed` | `value` bits in base `from` (2 or 16), `width` | the signed decimal number |
| `add`, `sub` | `value`, `value2` in base `from`, `width` | the result in base `to`; with `flags`, also carry and overflow |

A number may be written with spaces, underscores and the prefix of its base (`0b`, `0o`, `0x`); only values are
compared. With flags the mark has three equal parts.

## 4. ARC-8 processor and instruction encoding

### 4.1 Machine

8-bit data and addresses, 256 bytes of memory. Registers: `A` (accumulator), `B`, `PC`, `SP`, and for the animation
`IR`, `MAR`, `MDR`. Flags: Z (zero), N (bit 7 of the result), C (carry or borrow), V (signed overflow), I (interrupts
enabled). As one byte: Z, N, C, V, I from bit 0.

After reset every register, flag and counter is 0 and `SP` is `0xEF`. The stack grows down: a push writes `M[SP]` and
then decreases `SP`, a pop increases `SP` and then reads. `PC`, `SP` and addresses wrap at 256. The interrupt vectors
are at `0xF0` + number.

### 4.2 Instructions

An instruction is one byte, or two when it has an immediate, an address or a port.

| Opcode | Instruction | Effect | Flags |
|---|---|---|---|
| `00`, `01` | `HLT`, `NOP` | stop; nothing | |
| `10`, `11`, `12` | `LDA #n`, `LDA addr`, `LDA [B]` | `A` ← value | |
| `13`, `14` | `LDB #n`, `LDB addr` | `B` ← value | |
| `15`, `16` | `STA addr`, `STA [B]` | memory ← `A` | |
| `17`, `18` | `TAB`, `TBA` | `B` ← `A`; `A` ← `B` | |
| `20`, `21`, `34` | `ADD B`, `ADD #n`, `ADD addr` | `A` ← `A` + value | Z N C V |
| `22`, `23`, `35` | `SUB B`, `SUB #n`, `SUB addr` | `A` ← `A` − value; C is the borrow | Z N C V |
| `2A`, `2B`, `36` | `CMP B`, `CMP #n`, `CMP addr` | as `SUB`, `A` stays | Z N C V |
| `24`–`29` | `AND`, `OR`, `XOR` with `B` or `#n` | `A` ← result | Z N; C = V = 0 |
| `2C` | `NOT` | every bit of `A` inverted | Z N; C = V = 0 |
| `2D`, `2E` | `SHL`, `SHR` | `A` shifted by one; C is the bit shifted out | Z N C; V = 0 |
| `30`, `31` | `INC A`, `INC B` (`INC` alone is `A`) | + 1 | Z N V; C stays |
| `32`, `33` | `DEC A`, `DEC B` | − 1 | Z N V; C stays |
| `40`–`44` | `JMP`, `JZ`, `JNZ`, `JC`, `JN` | jump, on Z, not Z, C, N | |
| `45`, `46` | `CALL`, `RET` | push `PC` and jump; pop `PC` | |
| `50`–`53` | `PUSH A`, `PUSH B`, `POP A`, `POP B` | stack | |
| `60`, `61` | `IN port`, `OUT port` | `A` ← port; port ← `A` | |
| `70`, `71`, `72` | `EI`, `DI`, `IRET` | I = 1; I = 0; pop the flags, then `PC` | `IRET`: all |

Any other opcode stops the machine with a fault.

| Port | `IN` | `OUT` |
|---|---|---|
| 0 | the next character of the keyboard, or 0; it is taken | nothing |
| 1 | 1 when a character waits, else 0 | nothing |
| 2 | 0 | write `A` to the screen |
| 4 | 0 | set the timer: an interrupt every `A` instructions from now, 0 turns it off |
| 5 | 1 when the button was pressed since the last read, else 0 | nothing |

Any other port reads 0 and ignores writes.

### 4.3 Assembler

One statement on a line, after an optional label (`name:`). A semicolon starts a comment, except between quotes.
Mnemonics, registers and directives are not case sensitive, labels are. Numbers are decimal, `0x` or `0b`, or a
character in quotes; where a number is expected a label gives its address. `#` marks an immediate; a negative immediate
or `.byte` value (down to −128) is stored as its two's complement. Directives: `.org address`, `.byte v, v, ...` and
`.vector number, address`. A source is at most 4000 characters. Only the first error of a line is reported, by line
number: `too_long` (line 0), `label_duplicate`, `label_unknown`, `unknown`, `operand`, `range`, `overlap`.

The size of a program is the bytes of its instructions and `.byte` values; vectors do not count.

## 5. Interrupts and data transfer

### 5.1 Interrupts

Sources by number, which is also the priority (lowest first): 0 timer, 1 keyboard, 2 button. A request waits until it
is taken, also while I is 0; a second request of the same source is not counted separately.

Before every instruction the events that are due (`at` ≤ instructions done) are handed to their devices. Then, if I is
1 and a request waits, the machine enters the interrupt instead of the instruction: push `PC`, push the flags, I ← 0,
`PC` ← `M[0xF0 + number]`. Entering is a step but not an instruction: it does not count for the timer or the events.
The timer requests after the instruction that completes its period.

### 5.2 The checks

`cpu_run`: `solution`, `watch` (`a`, `b`, `output`, `memory`: addresses), `tests` (each `memory`: bytes by address, set
before the start, and `keys`: characters that wait in the keyboard), `maxSteps` (default 1000, at most 100000; an
instruction and an interrupt entry each count) and `maxBytes`. A test is passed when the program halts and the watched
values equal those the solution leaves on the same test. Each test is an equal part of the mark.

`irq_trace`: `program`, `timer`, `events`, `maxSteps` and `asks` (`order`, `pc`, `flags`, `sp`). The values are those
of the first interrupt the program takes: the `PC` and flags pushed on the stack and `SP` when the handler starts. The
order is `finish`, `save_pc`, `save_flags`, `disable`, `vector`, `handler`, `restore_flags`, `restore_pc`, `resume`,
all right or nothing. Each thing asked is an equal part of the mark.

### 5.3 Data transfer

`bytes` bytes, the device has a new one every `period` cycles; the handler takes `isr` cycles, setting up the DMA
`setup` cycles. With `arrival` = `bytes` × `period`:

| Method | Cycles in all | Processor busy |
|---|---|---|
| programmed | `arrival` + 1 | all of them |
| interrupt | `bytes` × max(`period`, `isr`) + (`isr` if `period` ≥ `isr`, else `period`) | `bytes` × `isr` |
| DMA | `setup` + `arrival` + `isr` | `setup` + `bytes` + `isr` |

The busy share is a whole percent, halves rounded up.

## 6. Memory: cache, paging, segmentation

*Not specified yet (phase E).* Decided: on a tie of a replacement rule the lower frame index is chosen.

## 7. Process scheduling

*Not specified yet (phase E).*

## 8. Assembly (`engine/parts`, `engine/build`)

The catalogue (cases, parts, supplies, places, stages, purposes) is data in `engine/parts`; `qtype_archlab` reads a copy
of it written by `tests/fixtures/make-build-vectors.mjs`. A *build* is the list of what was put in, in order: part (or
supply), place and turn. As text it is `part@place` or `part@place@turn`, separated by commas; at most 64 entries, and
entries not of this form are left out. An unknown case is read as `atx_mid`.

### 8.1 What is refused

An entry that cannot be made is refused with the first reason of this list, and a build is always replayed entry by entry,
so a refused entry of a text is simply dropped. Taking an entry out replays the rest, which takes out what depended on it.

| Reason | When |
|---|---|
| `toomany` | 64 entries are in |
| `stock` | every piece of the part is used, or the id is unknown |
| `place` | the part or supply does not go to that place |
| `taken` | the place is taken |
| `noboard` | processor, memory, M.2, card, paste, the board's power or front panel cables or a data cable without a board |
| `nocpu` | paste or cooler without a processor |
| `covered` | paste when the cooler is already on |
| `form` | the case does not take the format of the board |
| `socket`, `coolersocket` | processor or cooler for another socket |
| `coolerheight`, `gpulength` | higher or longer than the case allows |
| `ramtype`, `noslot` | other memory type; the board lacks the slot (a board with two memory slots has A2 and B2) |
| `notch` | a processor (turns 0 to 3) or a memory stick (0 or 1) turned the wrong way; only 0 fits |
| `noconnector`, `nopsuplug` | the card has no such power plug; the supply has no free cable (or is not in) |
| `nopsu`, `nodrive` | a power cable without a supply; a drive cable without a drive |
| `nostandoffs` | guided assembly: the board before the standoffs |
| `order` | guided assembly with `stepOrder`: an entry of an earlier stage than one already in |

The stages are: standoffs; board; processor; paste; cooler; memory; M.2; cards; supply and power cables; drives and their
cables; front panel; fans. Free assembly (`constraints.mode` = `free`) refuses neither `nostandoffs` nor `order`.

### 8.2 What is judged

- Required (each a part of the mark): standoffs, board, processor, paste, cooler, at least one memory stick, at least one
  drive for data, power supply, 24 pin cable, processor power cable, front panel.
- Four verdicts, counted only when nothing required is missing:
  1. no fault: `cooling` (the cooler's rating is below the processor's draw), `power` (the supply's watts times 100 are
     below the draw times 130), `novideo` (processor without graphics and no card), `gpupower` (a power plug of the card
     is empty), `drivecables` (a drive without data or power cable), `channels` (one stick not in A2, or two not in A2 and
     B2; more sticks are not judged);
  2. the requirements: `ramsize`, `needgpu`, `needssd`, `needhdd` of the purpose; `musthave` (`wifi`, `optical`); `ports`
     (the video outputs of the board count only with a processor that has graphics);
  3. `budget`: the price of the case and the parts that are in is not above `budgetMinor`;
  4. `order`: with `stepOrder`, no entry belongs to an earlier stage than one before it.

| Purpose | Memory | Also |
|---|---|---|
| `office` | 16 GB | an SSD |
| `gaming` | 16 GB | an SSD and a graphics card |
| `storage` | 8 GB | a hard disk |

### 8.3 Cabling

Each device fits sockets of one kind (`monitor_dp` the DisplayPort, `keyboard` any USB-A, and so on); a socket holds one
cable. Every device in a fitting socket is a right one.

## 9. BIOS setup and fault finding (`engine/bios`, `engine/faults`)

### 9.1 Settings and start

A machine has a boot order (devices `disk`, `usb`, `network`, `optical`), a list of devices that are bootable and a list
of signed ones. The settings are the date (`YYYY-MM-DD`), the time (`HH:MM`), virtualization, XMP, secure boot, the
fan profile (`silent`, `normal`, `performance`), the overclock (0 to 30 percent in steps of 5) and the setup password.
Changes are a draft until the student saves them (Exit tab); discarding returns to the saved CMOS.

`start`: the first bootable device in the boot order wins; with secure boot on, unsigned devices are skipped. No device
means no start.

### 9.2 Heat

`heat = overclock + (xmp ? 5 : 0) - cooling[fan]`, with cooling 0 (silent), 5 (normal), 10 (performance). Heat above 20
is `nostart`, above 10 is `unstable`, otherwise `stable`.

### 9.3 Goals and the `bios_state` check

A goal is a requirement on the saved settings (booting from a device, a switch on or off, a date, an outcome). The mark
is the share of goals met by the saved state. Answer: the serialized settings.

### 9.4 Faults (`diagnose`)

The parts are `psu`, `ram`, `gpu`, `cooler`, `disk`, `cable`, `battery`, `board`. The tools are `beep`, `rails`,
`smart` and `temps` (each costs 1 step); swapping a part costs 2 steps; at most 40 actions. Faults: `psu_dead`,
`psu_weak`, `ram_bad`, `gpu_dead`, `cooler_fan`, `disk_failing`, `disk_cable`, `battery_dead`. A swap of the faulty part
cures the machine.

`fault_id` answer: `{"a":[actions],"d":"part"}`. Mark 1 for the right part, plus 1 when the steps do not exceed
`maxSteps` (the total is 2 with a limit, otherwise 1). The fault name is in the `data-config` of the page, so a
determined student can read it; use the check for practice, not for a proctored test.

## 10. Machine state of the installation

*Not specified yet (phase F).*

# ArchLab filter for Moodle (filter_archlab)

ArchLab turns an exercise embedded in any Moodle text into a simulation of a computer system in the browser: number
systems, the processor and interrupts, memory, assembling a computer, BIOS and faults, processes and files, and
installing an operating system. It follows the Computer systems subject of the Serbian secondary school curriculum for
IT technicians (Prosvetni glasnik 12/2024). Parts and operating systems are generic, with no vendor names or looks.

ArchLab is a family of three plugins: `filter_archlab` (this one: the simulations), `tiny_archlab` (a TinyMCE button
that inserts exercises) and `qtype_archlab` (quiz questions graded on the server).

**Status: 0.2.0 alpha.** The number tools are interactive: base conversion with the steps, two's complement, addition
and subtraction with flags, bit operations, characters (ASCII and UTF-8) and units of data, with a mode in which the
student fills in the steps. Exercises of the other modules are shown read only.

Ready exercises (`data-preset`): `numbers-dec-bin`, `numbers-bin-hex`, `numbers-twos`, `numbers-overflow`,
`numbers-bitwise`, `numbers-utf8`, `numbers-units`, and `build-office` (read only).

## Use

```html
<div class="archlab-embed" data-archlab="1" data-preset="build-office"></div>
```

or with a scenario of your own in `data-config` (JSON, format in [docs/SEMANTICS.md](docs/SEMANTICS.md)).

## Install

Moodle 4.5 to 5.3, PHP 8.2 or later (64-bit). Put the plugin in `filter/archlab`, run the upgrade and switch the filter
on in *Site administration > Plugins > Filters > Manage filters*.

## Development

```bash
node --import ./tests/register.mjs --test tests/unit/*.test.mjs
node tests/fixtures/make-vectors.mjs          # after a change of the arithmetic
node tests/fixtures/make-schema-vectors.mjs   # after a change of the format
node tests/fixtures/make-convert-vectors.mjs  # after a change of the convert check
```

The vector files are copied to `qtype_archlab`, whose PHPUnit tests run the same cases.

## License

GNU GPL v3 or later.

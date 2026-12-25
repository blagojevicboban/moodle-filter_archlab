# ArchLab filter for Moodle (filter_archlab)

**Website:** [ArchLab on CodeLab Edu](https://codelabedu.com/computer-architecture-os-moodle) · [playground](https://codelabedu.com/play-archlab) · [free question packs](https://codelabedu.com/packs)

ArchLab turns an exercise embedded in any Moodle text into a simulation of a computer system in the browser: number
systems, the processor and interrupts, memory, assembling a computer, BIOS and faults, processes and files, and
installing an operating system. It follows the Computer systems subject of the Serbian secondary school curriculum for
IT technicians (Prosvetni glasnik 12/2024). Parts and operating systems are generic, with no vendor names or looks.

ArchLab is a family of three plugins: `filter_archlab` (this one: the simulations), `tiny_archlab` (a TinyMCE button
that inserts exercises) and `qtype_archlab` (quiz questions graded on the server).

**Status: 1.0.0 stable.** Eight modules are interactive. BIOS: setup screens (boot order, secure boot, XMP, overclock) and
fault finding with measurements and swapping parts. Numbers: base conversion with the steps, two's complement,
addition and subtraction with flags, bit operations, characters (ASCII and UTF-8) and units of data. Processor: the
8-bit ARC-8 with an assembler and the animated Von Neumann model, interrupts, and the three ways of data transfer.
Computer assembly: guided or free assembly in a drawing of the case, with the reason for every refusal, a check against
the customer's requirements and budget, and connecting devices to the back panel. Scheduling of processes (FCFS, SJF, SRTF, round robin, priority) with a Gantt chart, page replacement
(FIFO, LRU, the best possible), address translation, a cache, and file permissions (chmod, chown, who may read, write
or run). In practice mode every computed cell is left empty to fill in. Installing and configuring an operating system:
partitions, installing on a ready computer, two systems and the boot menu, accounts and policies, drivers, images,
backups and updates, judged by 60 kinds of assertion about the final state.

Ready exercises (`data-preset`): `numbers-dec-bin`, `numbers-bin-hex`, `numbers-twos`, `numbers-overflow`,
`numbers-bitwise`, `numbers-utf8`, `numbers-units`, `cpu-sum`, `cpu-countdown`, `cpu-echo`, `cpu-irq-timer`,
`cpu-irq-button`, `cpu-transfer`, `build-office`, `build-gaming`, `build-small`, `build-ports`, `bios-virtualization`, `bios-install-usb`, `bios-clock-password`, `bios-overclock`,
`bios-sandbox`, `fault-nopower`, `fault-noimage`, `fault-restarts`, `fault-clicking`, `fault-nodisk`, `fault-date`, `sched-fcfs`, `sched-sjf`, `sched-srtf`, `sched-rr`,
`sched-priority`, `mem-fifo`, `mem-lru`, `mem-opt`, `mem-translate`, `mem-cache`, `files-chmod`, `files-access`, `install-clean`, `install-linux`,
`install-dualboot`, `install-accounts`, `install-maintenance`, `build-fix-budget`,
`build-fix-faults`, `install-fix-group`, `install-fix-disk`, `bios-fix-boot`, `project-office`, `project-storage`. The instructions of ARC-8
are listed in [docs/SEMANTICS.md](docs/SEMANTICS.md), section 4, the rules of assembly in section 8 and BIOS and faults in section 9, memory in section 6, scheduling in section 7 and installation in section 10.

## Use

```html
<div class="archlab-embed" data-archlab="1" data-preset="build-office"></div>
```

or with a scenario of your own in `data-config` (JSON, format in [docs/SEMANTICS.md](docs/SEMANTICS.md)).

## In class

Every exercise keeps what the reader did, in the browser and on the server, so it opens again on another computer;
*Restore original* starts over. A teacher opens *Class* to see the copies of the students (names can be hidden for the
projector) and *Broadcast live* to let them follow the exercise. Copies are deleted after the number of days set in the
settings of the filter (365 by default). An exercise with a lab report (the `project-*` ones) has a place for the
explanation and a page to print or save as PDF.

Capabilities: `filter/archlab:sharework` (students), `filter/archlab:viewclasswork` and `filter/archlab:broadcast`
(teachers).

The [teacher guide](docs/TEACHER-GUIDE.md) maps every exercise to the curriculum and lists the real names and commands to say aloud.

## Install

Moodle 4.5 to 5.3, PHP 8.2 or later (64-bit). Put the plugin in `filter/archlab`, run the upgrade and switch the filter
on in *Site administration > Plugins > Filters > Manage filters*.

## Development

```bash
node --import ./tests/register.mjs --test tests/unit/*.test.mjs
node tests/fixtures/make-vectors.mjs          # after a change of the arithmetic
node tests/fixtures/make-schema-vectors.mjs   # after a change of the format
node tests/fixtures/make-convert-vectors.mjs  # after a change of the convert check
node --import ./tests/register.mjs tests/fixtures/make-cpu-vectors.mjs  # after a change of the processor or its checks
node --import ./tests/register.mjs tests/fixtures/make-build-vectors.mjs  # after a change of parts or assembly
node --import ./tests/register.mjs tests/fixtures/make-install-vectors.mjs  # after a change of the installation engine
```

The vector files are copied to `qtype_archlab` (the build ones and the catalogue by their script), whose PHPUnit tests run the same cases.

## Support the project

This plugin is free and open source, and every feature in it stays free. If it is useful in your teaching, you can support its development:

- [Sponsor on GitHub](https://github.com/sponsors/blagojevicboban)
- [Donate via PayPal](https://paypal.me/blagojevicboban)

A donation is voluntary. It does not unlock features or buy support. Bug reports and ideas are just as welcome in the issue tracker of this repository.

## License

GNU GPL v3 or later.

# Changelog

## 1.1.0 (2027-01-01)

- Optional Lab Tutor: with the plugin `local_labtutor` installed and switched on, a tutor character beside an exercise gives three levels of hints, never the solution. Without that plugin nothing changes.

## 1.0.2 (2026-12-28)

- The dark and high-contrast themes are readable everywhere: tables, their captions, the names of the buses, error
  messages, link buttons and the cards of the class view follow the theme. In 1.0.1 a table stayed white with light text.
- Address translation: the page table has the heading "Frame" instead of "Frame {$a}".
- Slightly darker grey text and orange Gantt bar in the light theme (contrast of at least 4.5 : 1).

## 1.0.1 (2026-12-28)

- Lazy-loaded all 48 AMD modules behind thin entry points (`viewer.js`, `question.js`) with per-module dynamic `import()` (`loadMount`), cutting global `first.js` weight from 241 KB to 2.8 KB.
- Replaced CSS `filter: invert(...)` dark and high-contrast themes with explicit CSS custom properties so SVG diagrams and fullscreen layouts stay crisp.
- Added parametric SVG Gantt chart (`ui/gantt_chart-lazy.js`) to the process scheduling module.
- The cabling exercise can be shown read only, so a teacher cannot change the work of a student in the grader.
- Added responsive mobile CSS rules (`@media (max-width: 768px)`), `WeakMap` deduplication in `text_filter::filter()`, modularized `engine/install_checks-lazy.js`, and added Privacy API PHPUnit tests and a Behat scenario.

## 1.0.0 (2026-12-13)

First stable release. 52 ready exercises, one for every outcome of the subject; a teacher guide
(docs/TEACHER-GUIDE.md) that maps each exercise to the curriculum and lists the real names and commands to say aloud.
No change of data: the engines, the format and the saved copies are those of 0.8.0.

## 0.8.0 (2026-12-11)

Teaching with the exercises. Five exercises of finding what is wrong (a computer over the budget or carelessly put
together, a user left out of a group, a wrong partition, a wrong boot order) and two project tasks with a lab report that
can be printed. Every exercise keeps the reader's copy (in the browser and on the server), has a class view for the
teacher, follow the teacher, light, dark and high contrast colours and full screen. New tables, capabilities, a
privacy provider and a cleanup task with the setting of how long copies are kept. In a scenario: `scene.setup` of the
build module and `constraints.report`.

## 0.7.0 (2026-12-11)

Installing and configuring an operating system: five ready computers with disks, firmware and devices; partition
tables and partitions, installing four generic systems with their requirements, two systems on one computer and the boot
menu, settings, accounts, groups and local policies, drivers, updates and upgrade, disk images, backups and the firmware.
Everything done is a list of commands; 60 kinds of assertion judge the state they leave. Five ready exercises.

## 0.6.0 (2026-12-11)

Memory, processes and files: scheduling with a Gantt chart and waiting and turnaround times (FCFS, SJF, SRTF, round robin,
priority), page replacement (FIFO, LRU, the best possible), address translation by a page table, a direct mapped or
set associative cache, and file permissions (owner, group, mode, chmod in octal and symbolic form, chown, who may
read, write or run). Every computed cell can be filled in first. Twelve ready exercises.

## 0.5.0 (2026-12-11)

BIOS and faults: a setup screen with tabs, a draft and the saved CMOS, boot order, secure boot, XMP and overclock with a
heat model, and an outcome panel; fault finding with beeps, voltage rails, SMART and temperatures, swapping parts and a
diagnosis with a step count. Eleven ready exercises.

## 0.4.0 (2026-12-11)

Computer assembly: a catalogue of generic parts with compatibility rules and the reason of every refusal, guided and free
assembly in a drawing of the case, a check of the requirements, budget and order, and connecting devices to the back panel.
Four ready exercises.

## 0.3.0 (2026-12-11)

The processor module: ARC-8 with an assembler, the Von Neumann model animated by instruction or micro-step,
interrupts of a timer, keyboard and button with the steps of the mechanism to put in order, and the cost of programmed,
interrupt driven and DMA transfer. Six ready exercises.

## 0.2.0 (2026-12-11)

Number tools: base conversion with the steps, two's complement, addition and subtraction with flags, bit operations,
characters in ASCII and UTF-8, units of data; a mode in which the student fills in the steps. Seven ready exercises.

## 0.1.0 (2026-12-11)

First version, the skeleton of the plugin: read-only view of exercises, the `archlab-v1` format and the integer arithmetic of the engine.

# ArchLab teacher guide

ArchLab simulates the Computer systems subject (Serbian secondary school curriculum for IT technicians, Prosvetni
glasnik 12/2024, second year, 70 hours of practice). The simulator uses generic parts and stylised operating systems:
a desktop system with a control panel (`OS-W` style) and a Linux-like system (`OS-L` style). It never shows a vendor name.
Below you find which exercise covers which topic, and which real names and commands to tell students next to it.

## How to use

1. Edit a page, label or quiz description, press the ArchLab button of the editor and pick an exercise (or paste
   `<div class="archlab-embed" data-archlab="1" data-preset="build-office"></div>`).
2. For a graded task add a question of the type *ArchLab* to a quiz and choose the check (see the table below).
3. During class open *Class* on the exercise to see what each student did, or *Broadcast live* to let them follow you.
4. Exercises with a lab report (`project-*`) have a field for the explanation and a page to print or save as PDF.

## Topics, exercises and checks

| Topic of the curriculum | Exercises (`data-preset`) | Check of a question |
|---|---|---|
| Number systems, data representation, units | `numbers-dec-bin`, `numbers-bin-hex`, `numbers-twos`, `numbers-overflow`, `numbers-bitwise`, `numbers-utf8`, `numbers-units` | `convert` |
| Von Neumann model, central unit, programs | `cpu-sum`, `cpu-countdown`, `cpu-echo` | `cpu_run` |
| Interrupts and data transfer | `cpu-irq-timer`, `cpu-irq-button`, `cpu-transfer` | `irq_trace`, `cpu_run` |
| Case, power supply, board, processor, memory, drives, graphics card, ports, assembly | `build-office`, `build-gaming`, `build-small`, `build-ports` | `build` |
| BIOS and CMOS | `bios-virtualization`, `bios-install-usb`, `bios-clock-password`, `bios-overclock`, `bios-sandbox` | `bios_state` |
| Faults, testing, replacing parts | `fault-nopower`, `fault-noimage`, `fault-restarts`, `fault-clicking`, `fault-nodisk`, `fault-date` | `fault_id` |
| Processes and scheduling | `sched-fcfs`, `sched-sjf`, `sched-srtf`, `sched-rr`, `sched-priority` | `schedule` |
| Memory, paging, cache | `mem-fifo`, `mem-lru`, `mem-opt`, `mem-translate`, `mem-cache` | `paging` |
| File system, permissions | `files-chmod`, `files-access` | `fs_perm` |
| Installing an operating system, dual boot, accounts, policies, drivers, updates, images | `install-clean`, `install-linux`, `install-dualboot`, `install-accounts`, `install-maintenance` | `machine_state` |
| Finding what is wrong | `build-fix-budget`, `build-fix-faults`, `install-fix-group`, `install-fix-disk`, `bios-fix-boot` | `build`, `machine_state`, `bios_state` |
| Project task, lab report | `project-office`, `project-storage` | `build` and the report |

## Real names and commands to say aloud

The simulator does not show them; students meet them in practice.

| In ArchLab | In a real system |
|---|---|
| Desktop system with a control panel | Windows: Settings and Control Panel, Disk Management, Device Manager, Local Users and Groups, Local Security Policy |
| Linux-like system | Linux: `lsblk`, `fdisk`, `mkfs`, `useradd`, `groupadd`, `chmod`, `chown`, package manager update and upgrade |
| Setup screen | BIOS or UEFI setup; the key to open it differs by maker (Del, F2, F10, Esc) |
| Boot menu with two systems | A boot manager such as GRUB or the Windows boot manager |
| Disk partitions (table of partitions) | MBR and GPT; for Windows `diskpart`, for Linux `parted` |
| Image of a disk | Backup tools or imaging tools of the school |
| Permissions `rwx`, octal | `ls -l`, `chmod 754 file`, `chown user:group file` |
| Socket kinds (`hdmi`, `dp`, `rj45`, `usb_c`) | HDMI, DisplayPort, Ethernet, USB Type-C |

Parts are generic: `S1` socket, `DDR5`, `ATX`. When you teach, name real socket families, memory generations and board
formats yourself and ask students to map them.

## What to know before grading

- Checks never compare text or pictures. `cpu_run`, `schedule`, `paging` and `fs_perm` run the same engine on the
  server and compare the result; `build`, `bios_state`, `fault_id` and `machine_state` judge the final state
  (every assertion has a reason shown to the student).
- Exercises are deterministic: the same input gives the same result in the browser and on the server.
- Students' copies are kept for the number of days in the filter settings (365 by default) and deleted by a task.
- A phone works: pick a part, then pick the place (two taps); the keyboard works everywhere.

## Out of scope

Real hardware and photographs, running a real operating system, network settings (use NetLab), shell scripting (use
ShellLab), cryptography and hardening (use CyberLab), floating point numbers.

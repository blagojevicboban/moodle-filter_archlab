# ArchLab: šta je urađeno i šta je sledeće

Plan po fazama je u `DOCS/PLAN-00-archlab.md` (van repozitorijuma). Svi komiti su lokalni, ništa nije pušovano.

## Urađeno

- [x] Faza 0 (0.1.0): kostur tri plugina, `u32` (JS i PHP), format `archlab-v1`, prikaz preseta samo za čitanje.
- [x] Faza A (0.2.0): brojni sistemi i zapis podataka, provera `convert` u `qtype_archlab`.
- [x] Faza B (0.3.0): ARC-8, prekidi, prenos podataka; provere `cpu_run` i `irq_trace`.
- [x] Faza C (0.4.0, 2026-12-11): sklapanje računara.
  - Katalog generičkih delova i pravila kompatibilnosti, uz obrazloženje svakog odbijanja (`docs/SEMANTICS.md`, deo 8).
  - Crtež unutrašnjosti kućišta (SVG); vođeno i slobodno sklapanje; miš, dodir i tastatura; ESD napomena.
  - Provera: obavezni delovi, ispravnost, zahtevi kupca, budžet i redosled.
  - Povezivanje periferija na zadnju ploču.
  - Preseti `build-office`, `build-gaming`, `build-small`, `build-ports`.
  - `qtype_archlab`: provera `build` (PHP blizanac, isti JSON slučajevi kao JS; forma odbija nerešive zahteve).
  - Stringovi na `en`, `sr_lt`, `sr_cr`.

## Provera faze C

Prošlo:

- JS testovi: 30 za filter, 4 za tiny.
- PHP motor prema JS vektorima, bez Moodle-a: 180 slučajeva bez razlike, svih 12 scenarija rešivo.
- `amd/build` izgrađen, ESLint bez upozorenja.
- PHPUnit, phpcs, phpdoc i mustache (pre poslednjih ispravki).

Urađeno 2026-12-11 (druga sesija, Moodle 5.3 u WSL-u):

- [x] PHPUnit za sva tri plugina, phpcs, grunt (eslint, stylelint), upgrade: bez grešaka. Node: 31 (filter) i 4 (tiny).
- [x] Provera u browseru (`cdp-archlab.mjs`), tri uzastopna prolaza bez grešaka. Našla je grešku: utičnica `rj45` se završava cifrom,
  pa je kabliranje mreže uvek bilo pogrešno (ispravljeno, `socketKind`).

Još nije urađeno:

- [ ] `moodle-plugin-ci` (validate, phpdoc, mustache) nije instaliran u WSL-u; CI na GitHub-u će ih pokrenuti.
- [ ] Probati na pravom telefonu (dodir na malim mestima u crtežu).

## Sledeće

- [x] Faza D (0.5.0): BIOS, POST i kvarovi (provera u browseru, 2 uzastopna prolaza bez grešaka).
- [x] Faza E (0.6.0): raspoređivanje procesa (FCFS, SJF, SRTF, RR, prioritet, Gantt), zamena stranica (FIFO, LRU, OPT),
  prevođenje adresa, keš, dozvole nad datotekama (chmod, chown, pristup); provere `schedule`, `paging`, `fs_perm`;
  12 gotovih vežbi. PHP blizanci prema istim vektorima (`tests/fixtures/make-os-vectors.mjs`).
  Odloženo: segmentacija, sinhronizacija (trka, mutex, semafor, zastoj), dijagram stanja procesa, drajveri i upravljanje
  uređajima (`machine_state` ide u fazu F), hijerarhija memorije kao sortiranje, ACL prikaz, grafikon Gantta kao crtež.
- [ ] Faze F-H: instalacija OS, pedagogija, 1.0.0.

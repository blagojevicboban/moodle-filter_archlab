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

Još nije urađeno (`~/moodle` je koristila druga sesija):

- [ ] Ceo `devtools/handoff/verify.sh init` na komitovanom stanju (posle PHPUnit-a menjani su `engine/build.php`,
  `engine/build.js` i `modules/build.js`).
- [ ] Provera u browseru (`devtools/handoff/browser.sh`): `cdp-archlab.mjs` i `archlabtest.php` su dopunjeni za fazu C,
  ali nisu pokrenuti.
- [ ] Probati na pravom telefonu (dodir na malim mestima u crtežu).

## Sledeće

- [ ] Faza D (0.5.0): BIOS, POST i kvarovi.
- [ ] Faza E-H: memorija i OS, instalacija, pedagogija, 1.0.0.

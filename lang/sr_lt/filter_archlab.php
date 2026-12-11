<?php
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
 * Language strings for filter_archlab, language 'sr_lt'.
 *
 * @package    filter_archlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['asm_label_duplicate'] = 'Ova labela već postoji.';
$string['asm_label_unknown'] = 'Takva labela ne postoji.';
$string['asm_operand'] = 'Operand ne odgovara instrukciji.';
$string['asm_overlap'] = 'Ovaj bajt memorije je već zauzet.';
$string['asm_range'] = 'Broj je van opsega.';
$string['asm_too_long'] = 'Program je predugačak.';
$string['asm_unknown'] = 'Nepoznata instrukcija.';
$string['bus_address'] = 'Adresna magistrala';
$string['bus_control'] = 'Upravljačka magistrala';
$string['bus_data'] = 'Magistrala podataka';
$string['button_assemble'] = 'Asembliraj i resetuj';
$string['button_check'] = 'Proveri';
$string['button_down'] = 'Pomeri nadole';
$string['button_micro'] = 'Mikrokorak';
$string['button_press'] = 'Pritisni taster';
$string['button_run'] = 'Pokreni';
$string['button_show'] = 'Prikaži rešenje';
$string['button_step'] = 'Instrukcija';
$string['button_up'] = 'Pomeri nagore';
$string['check_result'] = 'Tačno: {$a}';
$string['cpu_alu'] = 'ALU i flegovi';
$string['cpu_cu'] = 'Upravljačka jedinica';
$string['cpu_io'] = 'Ulaz i izlaz';
$string['cpu_name'] = 'Procesor ARC-8';
$string['error_config'] = 'Ova ArchLab vežba ne može da se pročita ({$a}).';
$string['error_number'] = 'Ovo nije ceo broj u izabranoj osnovi (najviše 32 bita).';
$string['error_operand'] = 'Oba operanda moraju biti celi brojevi koji staju u izabranu širinu.';
$string['error_range'] = 'U ovoj širini mogu da se zapišu samo brojevi {$a}.';
$string['filtername'] = 'ArchLab';
$string['flag_carry'] = 'Fleg prenosa (pozajmice)';
$string['flag_negative'] = 'Fleg negativnog';
$string['flag_overflow'] = 'Fleg prekoračenja';
$string['flag_zero'] = 'Fleg nule';
$string['head_ascii'] = 'ASCII';
$string['head_bits'] = 'Bitovi';
$string['head_busy'] = 'Procesor zauzet';
$string['head_bytes'] = 'Bajtovi';
$string['head_char'] = 'Znak';
$string['head_code'] = 'Kodna tačka';
$string['head_digit'] = 'Cifra';
$string['head_dividend'] = 'Deljenje';
$string['head_free'] = 'Procesor slobodan';
$string['head_method'] = 'Način';
$string['head_percent'] = 'Udeo zauzetosti';
$string['head_product'] = 'Cifra × težina';
$string['head_quotient'] = 'Količnik';
$string['head_remainder'] = 'Ostatak';
$string['head_row'] = 'Red';
$string['head_signed'] = 'Sa znakom';
$string['head_step'] = 'Korak';
$string['head_sum'] = 'Zbir';
$string['head_total'] = 'Ukupno ciklusa';
$string['head_unit'] = 'Jedinica';
$string['head_unsigned'] = 'Bez znaka';
$string['head_weight'] = 'Težina mesta';
$string['input_a'] = 'A';
$string['input_b'] = 'B';
$string['input_base'] = 'Osnova operanada';
$string['input_bytes'] = 'Bajtova za prenos';
$string['input_from'] = 'Iz osnove';
$string['input_isr'] = 'Ciklusa obrade prekida';
$string['input_key'] = 'Tastatura';
$string['input_op'] = 'Operacija';
$string['input_period'] = 'Ciklusa između dva bajta';
$string['input_practice'] = 'Sam popunjavam korake';
$string['input_program'] = 'Program';
$string['input_setup'] = 'Ciklusa za pripremu DMA';
$string['input_text'] = 'Tekst';
$string['input_to'] = 'U';
$string['input_tool'] = 'Alat';
$string['input_unit'] = 'Jedinica';
$string['input_value'] = 'Broj';
$string['input_width'] = 'Širina u bitovima';
$string['irq_disable'] = 'Dalji prekidi se zabranjuju';
$string['irq_finish'] = 'Procesor završava tekuću instrukciju';
$string['irq_handler'] = 'Izvršava se prekidna rutina';
$string['irq_order'] = 'Poređajte korake prekida';
$string['irq_restore_flags'] = 'IRET vraća flegove sa steka';
$string['irq_restore_pc'] = 'IRET vraća programski brojač sa steka';
$string['irq_resume'] = 'Prekinuti program se nastavlja';
$string['irq_save_flags'] = 'Flegovi se čuvaju na steku';
$string['irq_save_pc'] = 'Programski brojač se čuva na steku';
$string['irq_vector'] = 'Adresa rutine se čita iz tabele vektora';
$string['label_bits'] = 'U komplementu dvojke';
$string['label_budget'] = 'Budžet';
$string['label_bytes'] = 'Bajtova';
$string['label_case'] = 'Kućište';
$string['label_hex'] = 'Heksadekadno';
$string['label_mode'] = 'Sklapanje';
$string['label_musthave'] = 'Mora da ima';
$string['label_ports'] = 'Priključci';
$string['label_purpose'] = 'Namena';
$string['label_result'] = 'Rezultat';
$string['label_steporder'] = 'Proverava se redosled koraka';
$string['label_stock'] = 'Dostupni delovi';
$string['line_error'] = 'Red {$a}:';
$string['memory_table'] = 'Memorija';
$string['method_dma'] = 'DMA';
$string['method_interrupt'] = 'Prekidi';
$string['method_programmed'] = 'Programirani U/I';
$string['mode_free'] = 'Slobodno';
$string['mode_guided'] = 'Vođeno';
$string['module_bios'] = 'BIOS, POST i kvarovi';
$string['module_build'] = 'Sklapanje računara';
$string['module_cpu'] = 'Procesor i prekidi';
$string['module_files'] = 'Datoteke i dozvole';
$string['module_install'] = 'Instalacija operativnog sistema';
$string['module_memory'] = 'Memorija';
$string['module_numbers'] = 'Brojni sistemi i podaci';
$string['module_processes'] = 'Procesi';
$string['no'] = 'Ne';
$string['notyet'] = 'Interaktivna vežba stiže u verziji {$a}.';
$string['op_add'] = 'A + B';
$string['op_sub'] = 'A − B';
$string['pluginname'] = 'ArchLab';
$string['preset_build_office'] = 'Kancelarijski računar';
$string['preset_cpu_countdown'] = 'Odbrojavanje';
$string['preset_cpu_echo'] = 'Tastatura na ekran';
$string['preset_cpu_irq_button'] = 'Prekid tasterom';
$string['preset_cpu_irq_timer'] = 'Prekid tajmerom';
$string['preset_cpu_sum'] = 'Zbir niza';
$string['preset_cpu_transfer'] = 'Načini prenosa podataka';
$string['preset_numbers_bin_hex'] = 'Binarni u heksadekadni';
$string['preset_numbers_bitwise'] = 'Bit maska';
$string['preset_numbers_dec_bin'] = 'Dekadni u binarni';
$string['preset_numbers_overflow'] = 'Sabiranje sa prekoračenjem';
$string['preset_numbers_twos'] = 'Negativan broj u komplementu dvojke';
$string['preset_numbers_units'] = 'Kapacitet diska';
$string['preset_numbers_utf8'] = 'Znakovi u UTF-8';
$string['privacy:metadata'] = 'ArchLab filter ne čuva lične podatke.';
$string['purpose_office'] = 'Kancelarijski posao';
$string['row_borrow'] = 'Pozajmica';
$string['row_carry'] = 'Prenos';
$string['row_inverted'] = 'Invertovani bitovi';
$string['row_magnitude'] = 'Apsolutna vrednost';
$string['row_plusone'] = 'Plus jedan';
$string['screen'] = 'Ekran';
$string['section_parts'] = 'Delovi';
$string['section_requirements'] = 'Zahtevi';
$string['section_rules'] = 'Pravila';
$string['state_fault'] = 'Zaustavljeno: nepoznata instrukcija.';
$string['state_halted'] = 'Zaustavljeno (HLT).';
$string['state_interrupt'] = 'Prekid: {$a}';
$string['state_limit'] = 'I dalje radi posle {$a} instrukcija.';
$string['state_ready'] = 'Spreman.';
$string['table_add'] = 'Bit po bit';
$string['table_bits'] = 'Bitska operacija';
$string['table_division'] = 'Uzastopno deljenje (cifre se čitaju odozdo)';
$string['table_places'] = 'Težine mesta';
$string['table_text'] = 'Znakovi i njihovi bajtovi';
$string['table_twos'] = 'Pravljenje negativnog broja';
$string['table_units'] = 'Bajtova u jednoj jedinici';
$string['tool_add'] = 'Sabiranje i oduzimanje';
$string['tool_bitwise'] = 'Bitske operacije';
$string['tool_convert'] = 'Pretvaranje brojnih sistema';
$string['tool_text'] = 'Znakovi (ASCII, UTF-8)';
$string['tool_twos'] = 'Komplement dvojke';
$string['tool_units'] = 'Jedinice podataka';
$string['transfer_table'] = 'Procesorsko vreme po načinu prenosa';
$string['yes'] = 'Da';
$string['yourvalue'] = 'Vaša vrednost';

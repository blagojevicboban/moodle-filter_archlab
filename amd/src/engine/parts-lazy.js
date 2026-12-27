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
 * The catalogue of generic computer parts. Pure data without Moodle imports. The PHP twin reads the copy that
 * tests/fixtures/make-build-vectors.mjs writes to qtype_archlab. Prices are in the smallest unit of money, draw and
 * watts in watts, lengths in millimetres.
 *
 * @module     filter_archlab/engine/parts-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const CASES = {
    'atx_mid': {price: 6000, forms: ['atx', 'matx', 'itx'], gpuMm: 330, coolerMm: 165},
    'matx_mini': {price: 5000, forms: ['matx', 'itx'], gpuMm: 280, coolerMm: 150},
    'itx_small': {price: 7000, forms: ['itx'], gpuMm: 210, coolerMm: 70},
};

const board = (form, socket, ram, ramSlots, m2, sata, pcie1, price, has, ports) =>
    ({type: 'board', form, socket, ram, ramSlots, m2, sata, pcie1, price, draw: 40, has, ports});

export const PARTS = {
    'board_atx_s1_d5': board('atx', 's1', 'd5', 4, 2, 4, 2, 18000, ['wifi'], ['hdmi', 'usb_a', 'usb_c', 'rj45', 'audio']),
    'board_matx_s1_d4': board('matx', 's1', 'd4', 4, 1, 4, 1, 9000, [], ['hdmi', 'vga', 'usb_a', 'rj45', 'audio']),
    'board_itx_s2_d5': board('itx', 's2', 'd5', 2, 1, 2, 0, 20000, ['wifi'], ['dp', 'hdmi', 'usb_a', 'usb_c', 'rj45', 'audio']),
    'cpu_s1_6c': {type: 'cpu', socket: 's1', price: 20000, draw: 65, graphics: true},
    'cpu_s1_12c': {type: 'cpu', socket: 's1', price: 32000, draw: 125, graphics: false},
    'cpu_s2_8c': {type: 'cpu', socket: 's2', price: 28000, draw: 105, graphics: true},
    'cooler_s1_low': {type: 'cooler', sockets: ['s1'], price: 2500, draw: 3, rating: 95, height: 65},
    'cooler_s1_tower': {type: 'cooler', sockets: ['s1'], price: 4000, draw: 4, rating: 180, height: 155},
    'cooler_s2_low': {type: 'cooler', sockets: ['s2'], price: 5000, draw: 4, rating: 120, height: 68},
    'ram_d5_8': {type: 'ram', ram: 'd5', gb: 8, price: 3000, draw: 5},
    'ram_d5_16': {type: 'ram', ram: 'd5', gb: 16, price: 5500, draw: 5},
    'ram_d4_8': {type: 'ram', ram: 'd4', gb: 8, price: 2200, draw: 5},
    'ssd_m2_512': {type: 'm2', price: 5000, draw: 7},
    'ssd_m2_1t': {type: 'm2', price: 8500, draw: 8},
    'ssd_sata_500': {type: 'ssd25', price: 4500, draw: 4},
    'hdd_2t': {type: 'hdd35', price: 6000, draw: 10},
    'dvd_rw': {type: 'optical', price: 2500, draw: 20, has: ['optical']},
    'gpu_pcie_8g': {type: 'gpu', price: 25000, draw: 150, length: 242, power: 1, ports: ['hdmi', 'dp']},
    'gpu_pcie_16g': {type: 'gpu', price: 60000, draw: 300, length: 320, power: 2, ports: ['hdmi', 'dp']},
    'wifi_pcie': {type: 'card', price: 3000, draw: 5, has: ['wifi']},
    'psu_450': {type: 'psu', watts: 450, pcie: 1, price: 5000},
    'psu_550': {type: 'psu', watts: 550, pcie: 1, price: 7000},
    'psu_750': {type: 'psu', watts: 750, pcie: 3, price: 11000},
    'fan_120': {type: 'fan', price: 1000, draw: 3},
};

/**
 * What is always at hand and costs nothing: screws, paste and cables, with the places each of them goes to.
 */
export const SUPPLIES = {
    'standoffs': ['standoffs'],
    'paste': ['paste'],
    'cable_atx24': ['atx24'],
    'cable_cpu8': ['cpu8'],
    'cable_pcie8': ['gpupower1', 'gpupower2'],
    'cable_sata_data': ['data_bay25', 'data_bay35', 'data_bay525'],
    'cable_sata_power': ['power_bay25', 'power_bay35', 'power_bay525'],
    'cable_front': ['front'],
};

/** The places of the parts of each type. */
export const SLOTS = {
    board: ['board'],
    cpu: ['cpu'],
    cooler: ['cooler'],
    ram: ['a1', 'a2', 'b1', 'b2'],
    m2: ['m2a', 'm2b'],
    gpu: ['pcie16'],
    card: ['pcie1a', 'pcie1b'],
    psu: ['psu'],
    ssd25: ['bay25'],
    hdd35: ['bay35'],
    optical: ['bay525'],
    fan: ['fanrear', 'fanfront'],
};

/** The stages of guided assembly, in order, with the places that belong to each. */
export const STAGES = [
    ['standoffs'], ['board'], ['cpu'], ['paste'], ['cooler'], ['a1', 'a2', 'b1', 'b2'], ['m2a', 'm2b'],
    ['pcie16', 'pcie1a', 'pcie1b'], ['psu', 'atx24', 'cpu8', 'gpupower1', 'gpupower2'],
    ['bay25', 'bay35', 'bay525', 'data_bay25', 'data_bay35', 'data_bay525', 'power_bay25', 'power_bay35', 'power_bay525'],
    ['front'], ['fanrear', 'fanfront'],
];

/** Ways a part can be turned before it is pushed in; only 0 fits the notch. */
export const TURNS = {cpu: 4, ram: 2};

/** What a purpose asks for. */
export const PURPOSES = {
    office: {ramGb: 16, gpu: false, ssd: true},
    gaming: {ramGb: 16, gpu: true, ssd: true},
    storage: {ramGb: 8, gpu: false, hdd: true},
};

/** The devices of the cabling exercise with the ports each of them fits. */
export const DEVICES = {
    'monitor_hdmi': ['hdmi'],
    'monitor_dp': ['dp'],
    'monitor_vga': ['vga'],
    'keyboard': ['usb_a'],
    'mouse': ['usb_a'],
    'printer': ['usb_a'],
    'phone': ['usb_c'],
    'network': ['rj45'],
    'speakers': ['audio_out'],
    'microphone': ['audio_in'],
};

/** The sockets of the back panel of the cabling exercise. */
export const REAR_PANEL = ['usb_a1', 'usb_a2', 'usb_a3', 'usb_a4', 'usb_c', 'hdmi', 'dp', 'vga', 'rj45', 'audio_out',
    'audio_in'];

/**
 * The kind of a socket of the back panel: the numbered USB-A sockets are one kind, the rest are what they are called.
 *
 * @param {string} socket
 * @returns {string}
 */
export const socketKind = (socket) => socket.replace(/^(usb_a)\d$/, '$1');

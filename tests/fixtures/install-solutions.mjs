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
 * One way to do each ready exercise of installation, for the tests.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
export const SOLUTIONS = {
    'install-clean': ['fw bootfirst usb', 'boot usb osw_11', 'table d1 gpt', 'create d1 1 esp efi',
        'create d1 200 ntfs system', 'install system', 'account add ana admin Tajna123', 'set language sr',
        'set timezone belgrade', 'set netprofile private'],
    'install-linux': ['fw bootfirst usb', 'boot usb osl_24', 'create d1 100 ext4 system', 'create d1 4 swap swap',
        'create d1 50 ext4 home', 'install system', 'account add peter admin Lozinka1', 'set timezone belgrade',
        'driver install audio'],
    'install-dualboot': ['fw bootfirst usb', 'boot usb osl_24', 'shrink system 300', 'create d1 99 ext4 linux',
        'install linux', 'account add student admin -', 'bootdefault system'],
    'install-accounts': ['boot disk', 'policy length 8', 'policy complexity on', 'policy lockout 5', 'policy screenlock 10',
        'account add ana standard Ana12345!', 'group add teachers', 'member add ana teachers', 'account disable guest'],
    'install-maintenance': ['boot disk', 'create d2 500 ntfs backup', 'create d2 300 ntfs copy',
        'image create before d1 backup', 'backup data copy', 'upgrade osw_11', 'update', 'driver install printer', 'fw update',
        'fw update'],
};

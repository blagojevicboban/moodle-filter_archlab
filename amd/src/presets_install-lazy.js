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
 * Ready exercises of installing and configuring an operating system. Pure data without Moodle imports.
 *
 * @module     filter_archlab/presets_install-lazy
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const install = (id, computer, checks, setup = []) => ({
    schema: 'archlab-v1', module: 'install', preset: id, scene: setup.length ? {computer, setup} : {computer},
    spec: {checks},
});

/** Commands that put OS-W 11 on the new computer, for exercises that start with an installed system. */
const INSTALLED = ['fw bootfirst usb', 'boot usb osw_11', 'table d1 gpt', 'create d1 1 esp efi',
    'create d1 200 ntfs system', 'install system'];

export default [
    install('install-clean', 'new', ['table d1 gpt', 'esp d1', 'installed osw_11', 'ossize osw_11 100',
        'haspart d1 ntfs 100', 'user osw_11 ana', 'haspassword osw_11 ana', 'language osw_11 sr',
        'timezone osw_11 belgrade', 'netprofile osw_11 private']),
    install('install-linux', 'old', ['installed osl_24', 'manager osl', 'swap 2', 'partcount d1 3', 'user osl_24 peter',
        'haspassword osl_24 peter', 'timezone osl_24 belgrade', 'device osl_24 audio']),
    install('install-dualboot', 'office', ['installed osw_10', 'installed osl_24', 'oscount 2', 'manager osl',
        'bootentry osw_10', 'bootentry osl_24', 'bootdefault osw_10', 'kept data', 'ossize osl_24 50',
        'user osl_24 student']),
    install('install-accounts', 'new', ['minlength osw_11 8', 'complexity osw_11 on', 'lockout osw_11 5',
        'screenlock osw_11 10', 'usertype osw_11 ana standard', 'haspassword osw_11 ana', 'group osw_11 teachers',
        'member osw_11 ana teachers', 'userdisabled osw_11 guest'],
    [...INSTALLED, 'account add admin admin -', 'account add guest standard -']),
    install('install-maintenance', 'office', ['image before', 'installed osw_11', 'level osw_11 2', 'kept data',
        'backup data copy', 'safebackup data', 'fwversion 3', 'device osw_11 printer']),
];

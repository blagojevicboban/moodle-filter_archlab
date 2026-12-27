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
 * Privacy provider tests for filter_archlab.
 *
 * @package    filter_archlab
 * @category   test
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_archlab\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use core_privacy\tests\provider_testcase;

/**
 * Unit tests for the filter_archlab Privacy API provider.
 *
 * @package    filter_archlab
 * @category   test
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \filter_archlab\privacy\provider
 */
final class provider_test extends provider_testcase {
    /**
     * Metadata describes both filter_archlab_work and filter_archlab_live tables.
     */
    public function test_get_metadata(): void {
        $collection = new collection('filter_archlab');
        $collection = provider::get_metadata($collection);
        $names = array_map(static fn($item) => $item->get_name(), $collection->get_collection());
        $this->assertContains('filter_archlab_work', $names);
        $this->assertContains('filter_archlab_live', $names);
    }

    /**
     * Contexts, userlists, export and deletion cover both tables.
     */
    public function test_export_and_delete_user_data(): void {
        global $DB;
        $this->resetAfterTest();

        $gen = $this->getDataGenerator();
        $course = $gen->create_course();
        $page = $gen->create_module('page', ['course' => $course->id]);
        $context = \context_module::instance($page->cmid);
        $student = $gen->create_and_enrol($course, 'student');
        $teacher = $gen->create_and_enrol($course, 'editingteacher');

        $DB->insert_record('filter_archlab_work', (object) [
            'contextid' => $context->id,
            'workkey' => 'w0_abc',
            'userid' => $student->id,
            'state' => '{"value":"42"}',
            'status' => 'ok',
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_archlab_live', (object) [
            'contextid' => $context->id,
            'workkey' => 'w0_abc',
            'userid' => $teacher->id,
            'state' => '{"value":"42"}',
            'seq' => 1,
            'followminute' => 0,
            'followcount' => 0,
            'followers' => 0,
            'timemodified' => time(),
        ]);

        // Context discovery for student.
        $ctxlist = provider::get_contexts_for_userid($student->id);
        $this->assertEquals([$context->id], $ctxlist->get_contextids());

        // User discovery in context finds both student and teacher.
        $userlist = new userlist($context, 'filter_archlab');
        provider::get_users_in_context($userlist);
        $this->assertEqualsCanonicalizing([$student->id, $teacher->id], $userlist->get_userids());

        // Export student data.
        $approved = new approved_contextlist($student, 'filter_archlab', [$context->id]);
        provider::export_user_data($approved);
        $data = writer::with_context($context)->get_data([get_string('privacy:path', 'filter_archlab')]);
        $this->assertNotEmpty($data);

        // Delete student data only.
        provider::delete_data_for_user($approved);
        $this->assertEquals(0, $DB->count_records('filter_archlab_work', ['userid' => $student->id]));
        $this->assertEquals(1, $DB->count_records('filter_archlab_live', ['userid' => $teacher->id]));

        // Delete teacher via approved_userlist.
        $approvedusers = new approved_userlist($context, 'filter_archlab', [$teacher->id]);
        provider::delete_data_for_users($approvedusers);
        $this->assertEquals(0, $DB->count_records('filter_archlab_live', ['userid' => $teacher->id]));
    }
}

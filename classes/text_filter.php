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
 * ArchLab computer systems laboratory filter.
 *
 * @package    filter_archlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_archlab;

/**
 * Turns embedded ArchLab exercises (data-archlab) into simulations of computer systems.
 *
 * @package    filter_archlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class text_filter extends \core_filters\text_filter {
    /** @var \WeakMap|null Tracks pages where the viewer AMD module has already been scheduled. */
    private static ?\WeakMap $loadedpages = null;

    /**
     * Load the ArchLab viewer AMD module when the text contains an embedded exercise.
     *
     * @param string $text
     * @param array $options
     * @return string
     */
    public function filter($text, array $options = []) {
        global $PAGE;
        if (!is_string($text) || strpos($text, 'data-archlab') === false) {
            return $text;
        }
        if (self::$loadedpages === null) {
            self::$loadedpages = new \WeakMap();
        }
        if (!isset(self::$loadedpages[$PAGE])) {
            self::$loadedpages[$PAGE] = true;
            // The class view: students send their changed copies of the exercises, teachers see the copies of the class.
            $context = $PAGE->context;
            $work = ['contextid' => $context->id, 'share' => false, 'view' => false, 'broadcast' => false, 'follow' => false];
            if (isloggedin() && !isguestuser() && $context->get_course_context(false)) {
                $work['share'] = has_capability('filter/archlab:sharework', $context);
                $work['view'] = has_capability('filter/archlab:viewclasswork', $context);
                // Follow the teacher: the teacher broadcasts, everyone else who is logged in may follow.
                $work['broadcast'] = has_capability('filter/archlab:broadcast', $context);
                $work['follow'] = !$work['broadcast'];
            }
            // The tutor character (local_labtutor, optional): null when the plugin is missing or off on this page.
            $tutor = class_exists('\\local_labtutor\\local\\tutor') ? \local_labtutor\local\tutor::config($context) : null;
            $PAGE->requires->js_call_amd('filter_archlab/viewer', 'init', [$work, $tutor]);
        }
        return $text;
    }
}

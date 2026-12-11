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
 * Tests of the ArchLab filter.
 *
 * @package    filter_archlab
 * @category   test
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_archlab;

/**
 * Tests of the ArchLab filter.
 *
 * @covers \filter_archlab\text_filter
 */
final class text_filter_test extends \advanced_testcase {
    /**
     * Text without an exercise is returned unchanged.
     */
    public function test_plain_text_unchanged(): void {
        $this->resetAfterTest();
        $filter = new text_filter(\context_system::instance(), []);
        $this->assertSame('<p>Hello</p>', $filter->filter('<p>Hello</p>'));
    }

    /**
     * An exercise is kept as it is: the viewer module builds it in the browser.
     */
    public function test_embed_is_kept(): void {
        $this->resetAfterTest();
        $filter = new text_filter(\context_system::instance(), []);
        $html = '<div class="archlab-embed" data-archlab="1" data-preset="build-office"></div>';
        $this->assertSame($html, $filter->filter($html));
    }
}

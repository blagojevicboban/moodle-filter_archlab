@filter @filter_archlab @javascript
Feature: Render an embedded ArchLab exercise
  In order to practise computer systems concepts
  As a student
  I need embedded ArchLab exercises to render interactively on a Moodle page

  Background:
    Given the following "courses" exist:
      | fullname | shortname |
      | Course 1 | C1        |
    And the following "users" exist:
      | username | firstname | lastname | email                |
      | student1 | Student   | One      | student1@example.com |
    And the following "course enrolments" exist:
      | user     | course | role    |
      | student1 | C1     | student |
    And the "archlab" filter is "on"
    And the following "activities" exist:
      | activity | course | idnumber | name        | content                                                                               |
      | page     | C1     | page1    | ArchLab lab | <div class="archlab-embed" data-archlab="1" data-preset="numbers-dec-bin"></div>      |

  Scenario: Student opens a page with an embedded ArchLab preset
    When I am on the "page1" "page activity" page logged in as student1
    Then ".filter-archlab-frame" "css_element" should exist
    And ".filter-archlab-card" "css_element" should be visible

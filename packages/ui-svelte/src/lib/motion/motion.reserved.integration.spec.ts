// Steps B and E (review 5, Q3): a Udixio component holds the kinds it animates, and a ContextMenu has no box to give. They are carried to
// Task 28 (reserveMotion by channel): each test is a todo here, in the triggers writing, and the fixture is its base.
import { describe, it } from 'vitest';

describe('a Udixio component holds the kinds it animates (step B)', () => {
  it.todo(
    'Snackbar: a presence on it is ignored and development names Snackbar; a press binds (Task 28)',
  );
  it.todo(
    'SideSheet: a presence on its panel is ignored, and development names SideSheet (Task 28)',
  );
  it.todo(
    'Menu: the surface of an open ContextMenu holds its presence, and a presence bound on it is ignored (Task 28)',
  );
});

describe('a Udixio component with no box to give (step E)', () => {
  it.todo(
    'ContextMenu: its root is marked none, the attachment binds nothing there nor on the trigger, and development says so (Task 28)',
  );
});

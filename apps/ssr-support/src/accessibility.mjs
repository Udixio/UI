import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

/** How long a component has to answer a key: it can render its new state, and move the focus, some frames later. */
const ANSWER_TIMEOUT = 5_000;

const describeFocus = (page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    return element === document.body
      ? 'nothing (the focus was lost to the page)'
      : `"${element.textContent.trim()}", ${element.outerHTML.slice(0, 200)}`;
  });

/** Waits for the focus to be on the element of `locator`, and says where it is otherwise. */
async function expectFocus(page, locator) {
  try {
    await locator
      .and(page.locator(':focus'))
      .waitFor({ state: 'attached', timeout: ANSWER_TIMEOUT });
  } catch {
    assert.fail(
      `the focus should be on ${locator}, and is on ${await describeFocus(page)}`,
    );
  }
}

const button = (page, name) => page.getByRole('button', { name, exact: true });

/** Presses each key in turn, and checks where the focus goes: a list of `[key, locator]`. */
async function walk(page, steps) {
  for (const [key, locator] of steps) {
    await page.keyboard.press(key);
    await expectFocus(page, locator);
  }
}

/** How long the page is kept busy while keys are pressed, in ms: they then all come in one go, before it renders again. */
const BUSY_MS = 150;

/** Presses keys as someone fast does on a slow page: each one comes before the page has rendered its answer to the one before. */
async function pressAtOnce(page, keys) {
  await page.evaluate((duration) => {
    setTimeout(() => {
      const end = performance.now() + duration;
      while (performance.now() < end);
    });
  }, BUSY_MS);
  await Promise.all(keys.map((key) => page.keyboard.press(key)));
  // A focus that is taken back is taken back when the page renders.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

/** What each component has to do for someone who only has a keyboard, on the page that every app shares. */
export const KEYBOARD_SCENARIOS = {
  'Chips: every chip and the field are reached, and left, with Tab': async (
    page,
  ) => {
    await button(page, 'Before recipients').focus();
    const field = page.getByRole('textbox', { name: 'Add to Recipients' });
    await walk(page, [
      ['Tab', button(page, 'Ada')],
      ['Tab', button(page, 'Grace')],
      ['Tab', field],
      ['Tab', button(page, 'After recipients')],
      ['Shift+Tab', field],
      ['Shift+Tab', button(page, 'Grace')],
      ['Shift+Tab', button(page, 'Ada')],
      ['Shift+Tab', button(page, 'Before recipients')],
    ]);
  },

  'Chips: a chip is added, edited and removed without losing the focus': async (
    page,
  ) => {
    const field = page.getByRole('textbox', { name: 'Add to Recipients' });
    await field.focus();
    await page.keyboard.type('Bob');
    await page.keyboard.press('Enter');
    // The field keeps the focus: only the new chip tells that the page has answered the key.
    await button(page, 'Bob').waitFor();
    await expectFocus(page, field);
    await walk(page, [
      ['ArrowLeft', button(page, 'Bob')],
      ['ArrowLeft', button(page, 'Grace')],
      ['Delete', button(page, 'Bob')],
      ['Home', button(page, 'Ada')],
      ['F2', page.getByRole('textbox', { name: 'Ada' })],
    ]);
    await page.keyboard.type(' Lovelace');
    await walk(page, [['Enter', button(page, 'Ada Lovelace')]]);
    await walk(page, [
      ['F2', page.getByRole('textbox', { name: 'Ada Lovelace' })],
    ]);
    await page.keyboard.type(' the first');
    await walk(page, [
      ['Escape', button(page, 'Ada Lovelace')],
      ['Backspace', button(page, 'Bob')],
      ['Backspace', field],
    ]);
  },

  // A screen reader puts the focus on the button it presses, though Tab does not reach it.
  'Chips: the remove button of a chip gives the focus to its neighbour': async (
    page,
  ) => {
    const remove = button(page, 'Remove Ada');
    const { width, height } = await remove.boundingBox();
    assert.ok(width >= 24 && height >= 24, `${width} by ${height} px`);
    await remove.focus();
    await walk(page, [['Enter', button(page, 'Grace')]]);
    assert.equal(await button(page, 'Ada').count(), 0);
  },

  'DatePicker: the days stay reachable once the month or the year changed':
    async (page) => {
      const next = button(page, 'Next month').first();
      const grid = page.getByRole('grid').first();
      const day = (name) => grid.getByRole('button', { name, exact: true });
      await next.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('grid', { name: 'July 2024' }).waitFor();
      await walk(page, [
        ['Tab', day('1')],
        ['ArrowRight', day('2')],
        ['ArrowDown', day('9')],
      ]);

      const header = page.getByRole('button', { name: /, Choose year$/ });
      await header.focus();
      await page.keyboard.press('Enter');
      await page
        .getByRole('button', { name: '2024, Choose year', expanded: true })
        .waitFor();
      await button(page, '2024').and(page.locator('[aria-current]')).waitFor();
      await walk(page, [
        ['Tab', button(page, '2024')],
        ['ArrowRight', button(page, '2025')],
        ['Enter', button(page, 'July 2025, Choose year')],
      ]);
    },

  'TextField: the calendar of a date is a dialog that takes and gives back the focus':
    async (page) => {
      const field = page.getByRole('textbox', { name: 'Departure' });
      const trigger = page
        .locator('fieldset')
        .filter({ has: field })
        .getByRole('button', { name: 'Choose date' });
      const dialog = page.getByRole('dialog', { name: 'Choose date' });
      const today = dialog.locator('[role="gridcell"] [aria-current="date"]');

      await field.focus();
      await walk(page, [
        ['Tab', trigger],
        ['Enter', today],
        ['Tab', dialog.getByRole('button', { name: 'Cancel' })],
        ['Tab', dialog.getByRole('button', { name: 'OK' })],
        ['Tab', dialog.getByRole('button', { name: /, Choose year$/ })],
        ['Shift+Tab', dialog.getByRole('button', { name: 'OK' })],
        ['Escape', trigger],
      ]);
      await dialog.waitFor({ state: 'detached' });

      await walk(page, [
        ['Enter', today],
        ['Enter', today],
      ]);
      await dialog.getByRole('button', { name: 'OK' }).focus();
      await walk(page, [['Enter', trigger]]);
      assert.match(await field.inputValue(), /^\d{4}-\d{2}-\d{2}$/);
    },

  'TextField: the keys pressed fast in a calendar are all followed, and none takes the focus back':
    async (page) => {
      const field = page.getByRole('textbox', { name: 'Departure' });
      const trigger = page
        .locator('fieldset')
        .filter({ has: field })
        .getByRole('button', { name: 'Choose date' });
      const dialog = page.getByRole('dialog', { name: 'Choose date' });
      const cancel = dialog.getByRole('button', { name: 'Cancel' });

      await trigger.focus();
      await walk(page, [
        ['Enter', dialog.locator('[role="gridcell"] [aria-current="date"]')],
      ]);
      await pressAtOnce(page, ['ArrowRight', 'ArrowRight', 'ArrowRight']);
      const inThreeDays = await page.evaluate(() => {
        const date = new Date();
        date.setDate(date.getDate() + 3);
        return date.toDateString();
      });
      const day = dialog.locator(`[data-date="${inThreeDays}"]`);
      await expectFocus(page, day);

      await pressAtOnce(page, ['Enter', 'Tab']);
      await expectFocus(page, cancel);
      await walk(page, [['Shift+Tab', day]]);
      await pressAtOnce(page, ['PageDown', 'Tab']);
      await expectFocus(page, cancel);
    },

  'TextField: the calendar of a date in error stays reachable': async (
    page,
  ) => {
    const field = page.getByRole('textbox', { name: 'Return' });
    await field.focus();
    await walk(page, [
      [
        'Tab',
        page
          .locator('fieldset')
          .filter({ has: field })
          .getByRole('button', { name: 'Choose date' }),
      ],
    ]);
  },

  'TextField: the options of a select open, move and close with the keys':
    async (page) => {
      const field = page.getByRole('combobox', { name: 'Country' });
      const option = (name) => page.getByRole('option', { name });
      await field.focus();
      for (const key of ['ArrowDown', 'Enter', 'Space']) {
        await walk(page, [
          [key, option('France')],
          ['ArrowDown', option('Japan')],
          ['Escape', field],
        ]);
        await page.getByRole('listbox').waitFor({ state: 'detached' });
      }
      await walk(page, [
        ['ArrowDown', option('France')],
        ['Tab', page.getByRole('combobox', { name: 'Language' })],
      ]);
      await page.getByRole('listbox').waitFor({ state: 'detached' });
    },

  'Select: the options open, move and close with the keys': async (page) => {
    const field = page.getByRole('combobox', { name: 'Language' });
    await field.focus();
    await walk(page, [
      ['ArrowDown', page.getByRole('option', { name: 'English' })],
      ['ArrowDown', page.getByRole('option', { name: 'Spanish' })],
      ['Escape', field],
    ]);
  },

  'Toolbar: one tab stop, moved by the arrows, and an overflow menu that gives back the focus':
    async (page) => {
      const more = button(page, 'More actions');
      const item = (name) => page.getByRole('menuitem', { name });
      await button(page, 'Bold').focus();
      await walk(page, [
        ['ArrowRight', button(page, 'Italic')],
        ['ArrowRight', more],
        ['Home', button(page, 'Bold')],
        ['End', more],
        ['Enter', item('Print')],
        ['ArrowDown', item('Share')],
        ['Enter', more],
      ]);
      await item('Print').waitFor({ state: 'hidden' });
      await walk(page, [
        ['Enter', item('Print')],
        ['Escape', more],
        ['Enter', item('Print')],
        ['Tab', page.getByRole('combobox', { name: 'Search files' })],
      ]);
      await item('Print').waitFor({ state: 'hidden' });
    },

  'SplitButton: its menu closes when the focus leaves it': async (page) => {
    const trigger = button(page, 'More formats');
    const item = page.getByRole('menuitem', { name: 'Download as CSV' });
    await trigger.focus();
    await walk(page, [
      ['Enter', item],
      ['Escape', trigger],
      ['Enter', item],
      ['Tab', button(page, 'Create')],
    ]);
    await item.waitFor({ state: 'hidden' });
  },

  'Search: the suggestions open, move and close with the keys': async (
    page,
  ) => {
    const field = page.getByRole('combobox', { name: 'Search files' });
    await field.focus();
    await page.keyboard.press('ArrowDown');
    await page.getByRole('option', { name: 'Report' }).waitFor();
    await walk(page, [['Escape', field]]);
  },

  'Button: it keeps the focus while it loads, and does not answer again':
    async (page) => {
      const publish = button(page, 'Publish');
      await publish.focus();
      await page.keyboard.press('Enter');
      await publish.and(page.locator('[aria-busy="true"]')).waitFor();
      await expectFocus(page, publish);
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
      await page.getByText('Publications: 1', { exact: true }).waitFor();
      await walk(page, [
        ['Shift+Tab', button(page, 'Favourite')],
        ['Tab', publish],
      ]);
    },

  'Carousel: the controls of a slide answer their keys, and the arrows move the focus':
    async (page) => {
      const slides = page
        .getByRole('region', { name: 'Articles' })
        .getByRole('group');
      await button(page, 'Follow').focus();
      await page.keyboard.press('Enter');
      await button(page, 'Followed').waitFor();
      await slides.first().focus();
      await walk(page, [
        ['ArrowRight', slides.nth(1)],
        ['ArrowLeft', slides.first()],
      ]);
    },

  'Tooltip: its buttons are reached with Tab, and Escape hides it': async (
    page,
  ) => {
    const trigger = button(page, 'Export');
    const tooltip = page
      .getByRole('tooltip')
      .filter({ has: button(page, 'Learn more') });
    await trigger.focus();
    await tooltip.waitFor();
    await walk(page, [
      ['Tab', button(page, 'Learn more')],
      ['Tab', button(page, 'Favourite')],
    ]);
    await tooltip.waitFor({ state: 'hidden' });

    await trigger.focus();
    await tooltip.waitFor();
    await walk(page, [
      ['Tab', button(page, 'Learn more')],
      ['Escape', trigger],
    ]);
    await tooltip.waitFor({ state: 'hidden' });

    await button(page, 'Copy').hover();
    await page.getByRole('tooltip').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('tooltip').waitFor({ state: 'hidden' });
  },

  'Tooltip: its text describes the control itself': async (page) => {
    const trigger = button(page, 'Copy');
    await trigger.focus();
    const tooltip = page.getByRole('tooltip');
    await tooltip.waitFor();
    assert.equal(
      await trigger.getAttribute('aria-describedby'),
      await tooltip.getAttribute('id'),
    );
  },

  'Dialog and SideSheet: they take the focus and give it back': async (
    page,
  ) => {
    await button(page, 'Delete file').focus();
    await walk(page, [
      ['Enter', button(page, 'Keep')],
      ['Escape', button(page, 'Delete file')],
    ]);
    await button(page, 'Show filters').focus();
    await walk(page, [
      [
        'Enter',
        page
          .getByRole('dialog', { name: 'Filters' })
          .getByRole('button', { name: 'Close Filters' }),
      ],
      ['Escape', button(page, 'Show filters')],
    ]);
  },

  'Snackbar: it is announced, and closing it gives back the focus': async (
    page,
  ) => {
    const send = button(page, 'Send');
    const message = page.getByText('Invitation sent');
    // A screen reader only announces what changes in a region that it already knows.
    const region = page
      .locator('[role="status"]:not([inert], [inert] *, [aria-hidden="true"])')
      .filter({ has: page.locator('[inert]') });
    await region.waitFor({ state: 'attached' });
    await send.focus();
    await page.keyboard.press('Enter');
    await message.waitFor();
    await button(page, 'Close the snackbar').last().focus();
    await walk(page, [['Enter', send]]);
    await region.waitFor({ state: 'attached' });
  },

  'NavigationRail: a landmark whose button says whether it is extended': async (
    page,
  ) => {
    const rail = page.getByRole('navigation');
    await rail
      .getByRole('button', { name: 'Close menu', expanded: true })
      .focus();
    await page.keyboard.press('Enter');
    await rail
      .getByRole('button', { name: 'Open menu', expanded: false })
      .waitFor();
  },
};

const axeSource = readFile(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
);

/** Fails with the rules that the page breaks, as it is now, and with the elements that break them. */
export async function expectNoViolation(page) {
  if (!(await page.evaluate(() => 'axe' in window)))
    await page.evaluate(await axeSource);
  const violations = await page.evaluate(async () => {
    // A colour that is still changing has the contrast of neither state. A progress indicator never ends.
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((it) => it.effect?.getComputedTiming().endTime !== Infinity)
        .map((it) => it.finished),
    );
    const { violations } = await window.axe.run(document, {
      // It asks for a landmark around everything: a popup is rendered at the end of the body, and its trigger leads to it.
      rules: { region: { enabled: false } },
    });
    return violations.flatMap(({ id, nodes }) =>
      nodes.map(({ html, failureSummary }) => ({ id, html, failureSummary })),
    );
  });
  assert.deepEqual(violations, []);
}

/** What only a background draws, and that tells a state: forced colours paint it with the canvas unless it takes a system colour. */
const DRAWN_BY_BACKGROUND = {
  'the handle of a switch': '[role="switch"] .handle',
  'the dot of a selected radio': '.radio:has(input:checked) .dot',
  'the value of a slider': '[role="slider"] .active-track',
  'the progress of an indicator': '[role="progressbar"] .active-indicator',
  'the indicator of the selected tab': '.tabs .indicator',
};

/** Fails with the parts that a page in forced colours no longer shows. */
export async function expectVisibleInForcedColors(page) {
  const hidden = await page.evaluate((parts) => {
    const canvas = getComputedStyle(document.body).backgroundColor;
    return Object.entries(parts)
      .filter(([, selector]) => {
        const part = document.querySelector(selector);
        return !part || getComputedStyle(part).backgroundColor === canvas;
      })
      .map(([name]) => name);
  }, DRAWN_BY_BACKGROUND);
  assert.deepEqual(hidden, []);
}

/** The states of the page that the rules are checked in: each one opens what it names. */
export const OPENED_STATES = {
  'an edited chip': async (page) => {
    await button(page, 'Ada').focus();
    await page.keyboard.press('F2');
    await page.getByRole('textbox', { name: 'Ada' }).waitFor();
  },
  'the calendar of a date field': async (page) => {
    await button(page, 'Choose date').first().click();
    await page.getByRole('dialog', { name: 'Choose date' }).waitFor();
  },
  'the years of a calendar': async (page) => {
    await page.getByRole('button', { name: /, Choose year$/ }).click();
    await button(page, '2025').waitFor();
  },
  'the options of a select field': async (page) => {
    await page.getByRole('combobox', { name: 'Country' }).click();
    await page.getByRole('listbox').waitFor();
  },
  'the options of a select': async (page) => {
    await page.getByRole('combobox', { name: 'Language' }).click();
    await page.getByRole('listbox').waitFor();
  },
  'the overflow of a toolbar': async (page) => {
    await button(page, 'More actions').click();
    await page.getByRole('menuitem', { name: 'Print' }).waitFor();
  },
  'the actions of a FAB menu': async (page) => {
    await button(page, 'Create').click();
    await button(page, 'New folder').waitFor();
  },
  'the suggestions of a search': async (page) => {
    await page.getByRole('combobox', { name: 'Search files' }).click();
    await page.getByRole('option', { name: 'Report' }).waitFor();
  },
  'a rich tooltip': async (page) => {
    await button(page, 'Export').focus();
    await page.getByRole('tooltip').waitFor();
  },
  'a dialog': async (page) => {
    await button(page, 'Delete file').click();
    await page.getByRole('dialog', { name: 'Delete the file?' }).waitFor();
  },
  'a modal side sheet': async (page) => {
    await button(page, 'Show filters').click();
    await page.getByRole('dialog', { name: 'Filters' }).waitFor();
  },
  'a snackbar': async (page) => {
    await button(page, 'Send').click();
    await page.getByText('Invitation sent').waitFor();
  },
};

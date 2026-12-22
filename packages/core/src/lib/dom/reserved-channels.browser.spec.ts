/**
 * Each shared controller that animates a component's own element reserves what it holds there (spec §5.3, `reserveMotion`): the channels
 * it animates, its presence, its layout. A motion of a reserved channel, or that takes a reserved presence or layout, bound on the
 * component is refused, in React, Angular and Svelte alike. Its destroy releases it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attach, defineMotion } from '@udixio/motion';
import { inspect } from '@udixio/motion/scope';
import { createDialogTransitionController } from './dialog.js';
import { createMenuTransitionController } from './menu-motion.js';
import { createSideSheetTransitionController } from './side-sheet.js';
import { createSnackbarTransitionController } from './snackbar.js';
import { createTooltipTransitionController } from './tooltip.js';
import { createTabPanelsController } from './tab-panels.js';
import { createMonthTransitionController } from './date-picker.js';
import { createFabMenuController } from './fab-menu.js';
import { createSearchResultsTransitionController } from './search.js';
import { createNavigationRailWidthController } from './navigation-rail.js';

const elements: HTMLElement[] = [];

function element(html = ''): HTMLElement {
  const el = document.createElement('div');
  el.innerHTML = html;
  document.body.append(el);
  elements.push(el);
  return el;
}

afterEach(() => {
  for (const el of elements.splice(0)) el.remove();
  vi.restoreAllMocks();
});

let reservedIds = 0;

/** What a component holds on an element, as the scope inspection reports it: its owner, its channels, its presence and its layout. */
function holdsOf(el: HTMLElement) {
  if (!el.id) el.id = `reserved-${++reservedIds}`;
  const path = `${el.localName}#${el.id}`;
  return inspect(el)
    .reservations.filter((reservation) => reservation.element === path)
    .map(({ owner, channels, presence, layout }) => ({
      owner,
      channels,
      presence,
      layout,
    }));
}

defineMotion('reserved-appear', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

describe('what each controller reserves on the element it animates', () => {
  it('Menu: the presence of its surface, and the opacity and the scale its motion animates', () => {
    const menu = element();
    const controller = createMenuTransitionController({ menu });
    expect(holdsOf(menu)).toEqual([
      {
        owner: 'Menu',
        channels: ['opacity', 'scale'],
        presence: true,
        layout: false,
      },
    ]);
    controller.destroy();
    expect(holdsOf(menu)).toEqual([]);
  });

  it('Dialog: the presence of its surface, and the opacity and the translate its motion animates', () => {
    const surface = element();
    const controller = createDialogTransitionController({
      surface,
      overlay: element(),
    });
    expect(holdsOf(surface)).toEqual([
      {
        owner: 'Dialog',
        channels: ['opacity', 'translate'],
        presence: true,
        layout: false,
      },
    ]);
    controller.destroy();
    expect(holdsOf(surface)).toEqual([]);
  });

  it('SideSheet: the presence of its panel, which it shows and hides, and its layout, since it animates its width', () => {
    const container = element();
    const controller = createSideSheetTransitionController({ container });
    expect(holdsOf(container)).toEqual([
      { owner: 'SideSheet', channels: ['width'], presence: true, layout: true },
    ]);
    controller.destroy();
    expect(holdsOf(container)).toEqual([]);
  });

  it('Snackbar: the presence, the opacity and the scale of its panel', () => {
    const panel = element();
    const controller = createSnackbarTransitionController({
      panel,
      open: true,
    });
    expect(holdsOf(panel)).toEqual([
      {
        owner: 'Snackbar',
        channels: ['opacity', 'scale'],
        presence: true,
        layout: false,
      },
    ]);
    controller.destroy();
    expect(holdsOf(panel)).toEqual([]);
  });

  it('Tooltip: the presence of its surface, and its layout, since it animates its height', () => {
    const surface = element();
    const controller = createTooltipTransitionController({ element: surface });
    expect(holdsOf(surface)).toEqual([
      {
        owner: 'Tooltip',
        channels: ['height', 'opacity'],
        presence: true,
        layout: true,
      },
    ]);
    controller.destroy();
    expect(holdsOf(surface)).toEqual([]);
  });

  it('TabPanel: each panel holds its presence from its attachment, whether or not it slides in', () => {
    const root = element('<div></div><div></div>');
    const [first, second] = Array.from(root.children) as HTMLElement[];
    const presence = {
      owner: 'TabPanel',
      channels: ['translate', 'opacity'],
      presence: true,
      layout: false,
    };
    const controller = createTabPanelsController({
      selectedIndex: null,
      onChange: () => undefined,
    });
    controller.attach(0, first);
    controller.attach(1, second);
    expect(holdsOf(first)).toEqual([presence]);
    expect(holdsOf(second)).toEqual([presence]);
    // From no selection to the first panel: no slide. Then to the second: the first leaves, and the second slides in.
    controller.select(0);
    controller.flush();
    controller.select(1);
    controller.flush();
    expect(holdsOf(first)).toEqual([presence]);
    expect(holdsOf(second)).toEqual([presence]);
    controller.destroy();
  });

  it('TabPanel: fifty selections hold one presence per panel, and destroy releases them', () => {
    const root = element('<div></div><div></div>');
    const controller = createTabPanelsController({
      selectedIndex: 0,
      onChange: () => undefined,
    });
    Array.from(root.children).forEach((panel, index) =>
      controller.attach(index, panel as HTMLElement),
    );
    const tabPanelHolds = () =>
      inspect(root).reservations.filter(
        (reservation) => reservation.owner === 'TabPanel',
      );
    for (let step = 0; step < 50; step++) {
      controller.select(step % 2 === 0 ? 1 : 0);
      controller.flush();
    }
    expect(tabPanelHolds()).toHaveLength(2);
    controller.destroy();
    expect(tabPanelHolds()).toHaveLength(0);
  });

  it('DatePicker: the channels of its month grid, translate and opacity, which it animates at each change of month', () => {
    const container = element();
    const controller = createMonthTransitionController({ container });
    expect(holdsOf(container)).toEqual([
      {
        owner: 'DatePicker',
        channels: ['translate', 'opacity'],
        presence: false,
        layout: false,
      },
    ]);
    controller.destroy();
    expect(holdsOf(container)).toEqual([]);
  });

  it('DatePicker: a motion that writes a channel of its month grid is refused, and development names the channel', () => {
    const container = element();
    const controller = createMonthTransitionController({ container });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attach(
      container,
      { change: { motion: 'reserved-appear', watch: 0 } },
      { development: true },
    );
    expect(attachment.binding('change')).toBeUndefined();
    expect(String(error.mock.calls[0]?.[0])).toContain(
      '"reserved-appear" ignored: DatePicker animates opacity on this element',
    );
    attachment.detach();
    controller.destroy();
  });

  it('FabMenu: the presence of its panel and of each action, and the layout of its trigger, whose size it morphs', () => {
    const root = element(
      '<button type="button">+</button><div><div data-fab-menu-action><button type="button">A</button></div></div>',
    );
    root.dataset.open = 'false';
    const trigger = root.querySelector('button')!;
    const panel = root.querySelector('div')!;
    const action = panel.querySelector<HTMLElement>('[data-fab-menu-action]')!;
    const controller = createFabMenuController({
      root,
      trigger,
      panel,
      onDismiss: () => undefined,
    });
    expect(holdsOf(panel)).toEqual([
      { owner: 'FabMenu', channels: [], presence: true, layout: false },
    ]);
    expect(holdsOf(action)).toEqual([
      {
        owner: 'FabMenu',
        channels: ['clipPath', 'opacity'],
        presence: true,
        layout: false,
      },
    ]);
    expect(holdsOf(trigger)).toEqual([
      {
        owner: 'FabMenu',
        channels: ['width', 'height', 'borderRadius'],
        presence: false,
        layout: true,
      },
    ]);
    expect(holdsOf(root)).toEqual([]);
    controller.destroy();
    expect(holdsOf(panel)).toEqual([]);
    expect(holdsOf(action)).toEqual([]);
    expect(holdsOf(trigger)).toEqual([]);
  });

  it('Search: the presence of its results, and their layout, since it animates their height', () => {
    const results = element();
    const controller = createSearchResultsTransitionController({
      element: results,
      open: false,
    });
    expect(holdsOf(results)).toEqual([
      {
        owner: 'Search',
        channels: ['height', 'opacity'],
        presence: true,
        layout: true,
      },
    ]);
    controller.destroy();
    expect(holdsOf(results)).toEqual([]);
  });

  it('NavigationRail: the layout of its rail, since it animates its width', () => {
    const rail = element();
    const controller = createNavigationRailWidthController({
      rail,
      extended: false,
    });
    expect(holdsOf(rail)).toEqual([
      {
        owner: 'NavigationRail',
        channels: ['minWidth', 'maxWidth'],
        presence: false,
        layout: true,
      },
    ]);
    controller.destroy();
    expect(holdsOf(rail)).toEqual([]);
  });
});

it('a motion of a reserved presence bound on the component is ignored, and development names the component', () => {
  const panel = element();
  const controller = createSnackbarTransitionController({ panel, open: true });
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const attachment = attach(panel, { presence: 'reserved-appear' });
  expect(attachment.binding('presence')).toBeUndefined();
  expect(panel.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(panel).opacity).toBe('1');
  expect(panel.style.opacity).toBe('');
  const reports = error.mock.calls.filter(([message]) =>
    String(message).includes(
      'Snackbar already holds the presence of this element',
    ),
  );
  expect(reports).toHaveLength(1);
  attachment.detach();
  controller.destroy();
});

/**
 * Each shared controller that animates a component's own element reserves what it holds there (spec §5.3, `reserveMotion`): the channels
 * it animates, its presence, its layout. A motion of a reserved channel, or that takes a reserved presence or layout, bound on the
 * component is refused, in React, Angular and Svelte alike. Its destroy releases it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attach, defineMotion } from '@udixio/motion';
import { inspect } from '@udixio/motion/scope';
import { createMenuTransitionController } from './menu-motion.js';
import { createSideSheetTransitionController } from './side-sheet.js';
import { createSnackbarTransitionController } from './snackbar.js';
import { createTooltipTransitionController } from './tooltip.js';
import { animateTabPanelEnter } from './tabs.js';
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
  it('Menu: the presence of its surface, which it shows and hides with a fade and a scale', () => {
    const menu = element();
    const controller = createMenuTransitionController({ menu });
    expect(holdsOf(menu)).toEqual([
      { owner: 'Menu', channels: [], presence: true, layout: false },
    ]);
    controller.destroy();
    expect(holdsOf(menu)).toEqual([]);
  });

  it('SideSheet: the presence of its panel, which it shows and hides, and its layout, since it animates its width', () => {
    const container = element();
    const controller = createSideSheetTransitionController({ container });
    expect(holdsOf(container)).toEqual([
      { owner: 'SideSheet', channels: [], presence: true, layout: true },
    ]);
    controller.destroy();
    expect(holdsOf(container)).toEqual([]);
  });

  it('Snackbar: the presence of its panel', () => {
    const panel = element();
    const controller = createSnackbarTransitionController({
      panel,
      open: true,
    });
    expect(holdsOf(panel)).toEqual([
      { owner: 'Snackbar', channels: [], presence: true, layout: false },
    ]);
    controller.destroy();
    expect(holdsOf(panel)).toEqual([]);
  });

  it('Tooltip: the presence of its surface, and its layout, since it animates its height', () => {
    const surface = element();
    const controller = createTooltipTransitionController({ element: surface });
    expect(holdsOf(surface)).toEqual([
      { owner: 'Tooltip', channels: [], presence: true, layout: true },
    ]);
    controller.destroy();
    expect(holdsOf(surface)).toEqual([]);
  });

  it('TabPanel: the presence of its panel, whether or not it slides in', () => {
    const panel = element();
    animateTabPanelEnter({ panel, direction: 0 });
    expect(holdsOf(panel)).toEqual([
      { owner: 'TabPanel', channels: [], presence: true, layout: false },
    ]);
    const sliding = element();
    animateTabPanelEnter({ panel: sliding, direction: 1 })?.cancel();
    expect(holdsOf(sliding)).toEqual([
      { owner: 'TabPanel', channels: [], presence: true, layout: false },
    ]);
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
      { owner: 'FabMenu', channels: [], presence: true, layout: false },
    ]);
    expect(holdsOf(trigger)).toEqual([
      { owner: 'FabMenu', channels: [], presence: false, layout: true },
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
      { owner: 'Search', channels: [], presence: true, layout: true },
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
      { owner: 'NavigationRail', channels: [], presence: false, layout: true },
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
  expect(panel.hasAttribute('data-motion-phase')).toBe(false);
  expect(getComputedStyle(panel).opacity).toBe('1');
  expect(panel.style.opacity).toBe('');
  expect(String(error.mock.calls[0]?.[0])).toContain(
    'Snackbar already holds the presence of this element',
  );
  attachment.detach();
  controller.destroy();
});

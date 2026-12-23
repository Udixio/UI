import { compile } from '@tailwindcss/node';
import { chromium, firefox, webkit } from 'playwright';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { motionBrowsers } from './test-support/motion-browsers.mjs';
import { navigationRailItemStyle } from '../../core/src/lib/styles/navigation-rail-item.style';
import { navigationRailStyle } from '../../core/src/lib/styles/navigation-rail.style';

type RailState = Parameters<typeof navigationRailStyle>[0];
type RailItemState = Parameters<typeof navigationRailItemStyle>[0];

/** The classes of a rail, its segments and one item, as the adapters render them in one state of the rail. */
function classesOf(isExtended: boolean) {
  const rail = navigationRailStyle({
    isExtended,
    alignment: 'top',
    variant: 'standard',
    className: undefined,
  } as RailState);
  const item = navigationRailItemStyle({
    label: 'Favorites',
    isSelected: false,
    variant: isExtended ? 'horizontal' : 'vertical',
  } as RailItemState);
  return {
    rail: rail.navigationRail,
    segments: rail.segments,
    item: item.navigationRailItem,
    container: item.container,
    icon: item.icon,
    label: item.label,
  };
}

type Classes = ReturnType<typeof classesOf>;

const markup = (classes: Classes) => `
  <div id="rail" class="${classes.rail}" style="min-width: 220px; max-width: 220px">
    <div id="segments" class="${classes.segments}">
      <button id="item" type="button" class="${classes.item}">
        <span id="container" class="${classes.container}">
          <span class="${classes.icon}" style="display: block; width: 24px; height: 24px"></span>
          <span class="${classes.label}">Favorites</span>
        </span>
        <span class="${classes.label}">Favorites</span>
      </button>
    </div>
  </div>`;

for (const name of motionBrowsers(process.env.MOTION_BROWSERS)) {
  const engine = { chromium, firefox, webkit }[
    name as 'chromium' | 'firefox' | 'webkit'
  ];
  describe(`Navigation rail item on collapse in ${name}`, () => {
    it('takes its content width on the first frame of the collapse, not the width of the rail', async () => {
      const { build } = await compile('@import "tailwindcss";', {
        base: resolve(__dirname, '..'),
        onDependency: () => undefined,
      });
      const extended = classesOf(true);
      const collapsed = classesOf(false);
      const css = build(
        Object.values({ ...extended, ...collapsed }).flatMap((list) =>
          list.split(/\s+/),
        ),
      );
      const browser = await engine.launch();
      try {
        const page = await browser.newPage();
        await page.setContent(markup(extended));
        await page.addStyleTag({ content: css });

        const measured = await page.evaluate((next) => {
          const byId = (id: string) =>
            document.getElementById(id) as HTMLElement;
          const rail = byId('rail');
          const segments = byId('segments');
          const item = byId('item');
          const container = byId('container');
          // The collapse, as a commit makes it: one synchronous class change, while the rail still shows its extended width.
          segments.className = next.segments;
          item.className = next.item;
          container.className = next.container;
          for (const label of item.querySelectorAll<HTMLElement>(
            `.${next.label.split(/\s+/)[0]}`,
          ))
            label.className = next.label;
          const first = item.getBoundingClientRect().width;
          // The width the item takes with its content, which is what a collapsing item must start from.
          const previous = item.style.width;
          item.style.width = 'max-content';
          const content = item.getBoundingClientRect().width;
          item.style.width = previous;
          return { first, content, rail: rail.getBoundingClientRect().width };
        }, collapsed);

        expect(measured.rail).toBeCloseTo(220, 0);
        expect(measured.first).toBeCloseTo(measured.content, 0);
        expect(measured.first).toBeLessThan(measured.rail - 20);
      } finally {
        await browser.close();
      }
    });
  });
}

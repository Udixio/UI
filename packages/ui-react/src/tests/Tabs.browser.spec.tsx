import './browser.css';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tab, TabGroup, TabPanel, TabPanels, Tabs } from '../lib/index.js';

/**
 * The real components in Chromium, with the stylesheet: the layout of the scroll row and of the panels is the one a reader sees.
 * The scroll row is 600 px wide, the width of a narrow screen, where eight tabs overflow it.
 */

// The components update from clicks dispatched here, so React runs in its act environment: each click is wrapped in `act`.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

/** Renders `ui` into a box `width` px wide, and returns the box. */
async function mount(
  ui: React.ReactElement,
  width = 600,
): Promise<HTMLElement> {
  const container = document.createElement('div');
  container.style.width = `${width}px`;
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
    root.render(ui);
  });
  return container;
}

/** Resizes the box that holds the components. */
function resize(container: HTMLElement, width: number): void {
  container.style.width = `${width}px`;
}

/** The offset of a tab's centre from the centre of the row, in px. */
function centreOffset(tab: HTMLElement, row: HTMLElement): number {
  const box = tab.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  return box.left + box.width / 2 - (rowBox.left + rowBox.width / 2);
}

const tabsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[role="tab"]'));
const rowOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[role="tablist"]')!;
const rootOf = (container: HTMLElement) =>
  container.firstElementChild as HTMLElement;
const scrollButton = (container: HTMLElement, side: 'back' | 'forward') =>
  container.querySelector<HTMLButtonElement>(
    `button[aria-label="Scroll tabs ${side}"]`,
  );
/** A button that is absent from the row is not shown. */
const isShown = (element: Element | null) =>
  element !== null && getComputedStyle(element).display !== 'none';

/** Eight tabs with long labels, well wider than a 600 px row, so one page press does not reach the end. */
const eightTabs = Array.from({ length: 8 }, (_, index) => (
  <Tab key={index} label={`Section ${index + 1} overview of the quarter`} />
));

afterEach(async () => {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
  document.documentElement.removeAttribute('data-motion-policy');
});

describe('Tabs scroll affordance in Chromium', () => {
  it('fades the overflowing end and shows its scroll button, with a fine pointer, at 600 px', async () => {
    expect(matchMedia('(pointer: fine)').matches).toBe(true);
    const container = await mount(<Tabs scrollable>{eightTabs}</Tabs>);
    const root = rootOf(container);

    await vi.waitFor(() =>
      expect(root.hasAttribute('data-overflow-end')).toBe(true),
    );
    expect(root.hasAttribute('data-overflow-start')).toBe(false);
    expect(isShown(scrollButton(container, 'forward'))).toBe(true);
    expect(isShown(scrollButton(container, 'back'))).toBe(false);
    expect(getComputedStyle(rowOf(container)).maskImage).toContain(
      'linear-gradient',
    );
  });

  it('reveals the next tabs and the start side on a click on the end button', async () => {
    const container = await mount(<Tabs scrollable>{eightTabs}</Tabs>);
    const row = rowOf(container);
    const last = tabsOf(container).at(-1)!;

    // One press moves the row by 80% of its visible width: the next tabs come into view, and the last tab is still beyond the edge.
    const page = row.clientWidth * 0.8;
    await act(async () => scrollButton(container, 'forward')!.click());

    await vi.waitFor(() => expect(row.scrollLeft).toBeCloseTo(page, 0), {
      timeout: 4000,
    });
    expect(last.getBoundingClientRect().left).toBeGreaterThan(
      row.getBoundingClientRect().right,
    );
    expect(rootOf(container).hasAttribute('data-overflow-start')).toBe(true);
    expect(isShown(scrollButton(container, 'back'))).toBe(true);
  });

  it('centres the tab that is selected, after a click on it', async () => {
    const container = await mount(<Tabs scrollable>{eightTabs}</Tabs>);
    const row = rowOf(container);

    const tab = tabsOf(container)[4]!;
    await act(async () => tab.click());

    await vi.waitFor(
      () => expect(Math.abs(centreOffset(tab, row))).toBeLessThanOrEqual(2),
      { timeout: 4000 },
    );
  });

  it('removes both sides and both buttons once the row is wide enough for every tab', async () => {
    const container = await mount(<Tabs scrollable>{eightTabs}</Tabs>);
    const root = rootOf(container);
    await vi.waitFor(() =>
      expect(root.hasAttribute('data-overflow-end')).toBe(true),
    );

    resize(container, 3000);

    await vi.waitFor(() =>
      expect(root.hasAttribute('data-overflow-end')).toBe(false),
    );
    expect(root.hasAttribute('data-overflow-start')).toBe(false);
    expect(isShown(scrollButton(container, 'forward'))).toBe(false);
    expect(isShown(scrollButton(container, 'back'))).toBe(false);
  });

  it('gives a row that is not scrollable no buttons and no overflow state, however many tabs it holds', async () => {
    const container = await mount(<Tabs>{eightTabs}</Tabs>);

    expect(scrollButton(container, 'forward')).toBeNull();
    expect(rootOf(container).hasAttribute('data-overflow-end')).toBe(false);
  });
});

describe('Tabs and TabPanels in Chromium', () => {
  it('goes from A to B to C without ever showing two panels, and ends on C alone', async () => {
    const container = await mount(
      <TabGroup>
        <Tabs>
          <Tab label="A" />
          <Tab label="B" />
          <Tab label="C" />
        </Tabs>
        <TabPanels>
          <TabPanel>Panel A</TabPanel>
          <TabPanel>Panel B</TabPanel>
          <TabPanel>Panel C</TabPanel>
        </TabPanels>
      </TabGroup>,
      600,
    );
    const panels = Array.from(
      container.querySelectorAll<HTMLElement>('[role="tabpanel"]'),
    );
    const [a, b, c] = panels as [HTMLElement, HTMLElement, HTMLElement];
    const [, tabB, tabC] = tabsOf(container);

    // Two selections in a row, while the first panel is still leaving.
    tabB!.click();
    tabC!.click();

    let worst = 0;
    const started = performance.now();
    await new Promise<void>((resolve) => {
      const frame = () => {
        const visible = panels.filter(
          (panel) =>
            !panel.hidden && parseFloat(getComputedStyle(panel).opacity) > 0,
        ).length;
        worst = Math.max(worst, visible);
        const busy =
          performance.now() - started < 100 ||
          a.getAnimations().length > 0 ||
          b.getAnimations().length > 0 ||
          c.getAnimations().length > 0;
        if (busy) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });

    expect(worst).toBeLessThanOrEqual(1);
    expect([a.hidden, b.hidden, c.hidden]).toEqual([true, true, false]);
    expect(c.textContent).toBe('Panel C');
  });
});

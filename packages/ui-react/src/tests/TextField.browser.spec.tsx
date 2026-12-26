import './browser.css';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { TextField, type ReactTextFieldProps } from '../lib/index.js';

/** The real component in Chromium, with the stylesheet: where its calendar and its options open is what a person sees. */

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

async function mountField(
  top: number,
  props: Partial<ReactTextFieldProps>,
): Promise<HTMLElement> {
  const container = document.createElement('div');
  container.style.cssText = `position: absolute; top: ${top}px; left: 24px; width: 300px`;
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  root.render(<TextField label="Day" variant="outlined" {...props} />);
  await vi.waitFor(() =>
    expect(container.querySelector('.content')).not.toBeNull(),
  );
  return container.querySelector('.content') as HTMLElement;
}

/** The popup once its place is settled: an adapter positions it in an effect. */
async function openPopup(name: string, role: 'dialog' | 'listbox') {
  await userEvent.click(page.getByRole('button', { name }));
  const popup = page.getByRole(role);
  await expect.element(popup).toBeVisible();
  await vi.waitFor(() =>
    expect(popup.element().contains(document.activeElement)).toBe(true),
  );
  return popup.element() as HTMLElement;
}

async function expectClearOf(field: HTMLElement, popup: HTMLElement) {
  const edge = field.getBoundingClientRect();
  // The label floats on the outline, above the edge of the field.
  const label = field.querySelector('.label') as HTMLElement;
  await Promise.allSettled(
    label.getAnimations().map(({ finished }) => finished),
  );
  const top = Math.min(edge.top, label.getBoundingClientRect().top);
  const box = popup.getBoundingClientRect();
  expect(box.top >= edge.bottom || box.bottom <= top).toBe(true);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(window.innerWidth);
}

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    root.unmount();
    container.remove();
  }
});

describe('TextField in the browser', () => {
  describe.each([
    ['a laptop', 1280, 800],
    ['a phone', 390, 700],
    ['a phone on its side', 800, 360],
  ])('on %s', (_, width, height) => {
    it.each([
      ['top', 0.05],
      ['middle', 0.45],
      ['bottom', 0.8],
    ])(
      'opens the calendar clear of a field at the %s of the screen, with its actions in view',
      async (_place, ratio) => {
        await page.viewport(width, height);
        const field = await mountField(height * ratio, { type: 'date' });
        const popup = await openPopup('Choose date', 'dialog');

        await expectClearOf(field, popup);
        for (const name of ['Cancel', 'OK']) {
          await expect
            .element(page.getByRole('button', { name }))
            .toBeInViewport({ ratio: 1 });
        }
      },
    );

    it.each([
      ['top', 0.05],
      ['middle', 0.45],
      ['bottom', 0.8],
    ])(
      'opens the options clear of a field at the %s of the screen',
      async (_place, ratio) => {
        await page.viewport(width, height);
        const field = await mountField(height * ratio, {
          type: 'select',
          options: Array.from({ length: 12 }, (_option, index) => ({
            value: `${index}`,
            label: `Option ${index}`,
          })),
        });
        await expectClearOf(field, await openPopup('Show options', 'listbox'));
      },
    );
  });
});

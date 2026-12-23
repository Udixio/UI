import './browser.css';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { Radio, RadioGroup, Select } from '../lib/index.js';

/** The real components in Chromium, with the stylesheet: the layout and the keys are the ones a person meets. */

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

async function mount(ui: React.ReactElement, css = ''): Promise<HTMLElement> {
  const container = document.createElement('div');
  container.style.cssText = css;
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  root.render(ui);
  await vi.waitFor(() =>
    expect(container.childElementCount).toBeGreaterThan(0),
  );
  return container;
}

const options = Array.from({ length: 12 }, (_, index) => ({
  value: `${index}`,
  label: `Option ${index}`,
}));
const field = () => page.getByRole('combobox', { name: 'Size' });
const list = () => document.querySelector<HTMLElement>('[role="listbox"]');
const listAtRest = async () => {
  await vi.waitFor(() => expect(list()).not.toBeNull());
  await Promise.allSettled(
    (list() as HTMLElement).getAnimations().map(({ finished }) => finished),
  );
  return (list() as HTMLElement).getBoundingClientRect();
};

afterEach(() => {
  document.documentElement.removeAttribute('data-motion-policy');
  for (const { root, container } of mounted.splice(0)) {
    root.unmount();
    container.remove();
  }
});

describe('Select in the browser', () => {
  it.each(['filled', 'outlined'] as const)(
    'opens a list as wide as its %s field, against its edge, even in a clipped box',
    async (variant) => {
      await page.viewport(600, 700);
      const box = await mount(
        <Select label="Size" variant={variant} options={options} />,
        'position: absolute; top: 40px; left: 40px; width: 240px; height: 70px; overflow: hidden',
      );
      const content = box.querySelector('.content') as HTMLElement;
      const edge = content.getBoundingClientRect();
      expect(edge.height).toBe(56);

      await userEvent.click(field());
      const popup = await listAtRest();
      expect(popup.width).toBeCloseTo(edge.width, 0);
      expect(popup.left).toBeCloseTo(edge.left, 0);
      expect(popup.top - edge.bottom).toBeGreaterThanOrEqual(0);
      expect(popup.top - edge.bottom).toBeLessThanOrEqual(8);
      // The list is over the box that would clip it.
      expect(
        list()?.contains(
          document.elementFromPoint(popup.left + 40, popup.bottom - 40),
        ),
      ).toBe(true);
    },
  );

  it('takes the option chosen when the list closes at once, under reduced motion', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const onValueChange = vi.fn();
    await mount(
      <Select label="Size" options={options} onValueChange={onValueChange} />,
    );
    await userEvent.click(field());
    await userEvent.click(page.getByRole('option', { name: 'Option 2' }));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(onValueChange.mock.calls).toEqual([['2'], ['3']]);
    await vi.waitFor(() => expect(list()).toBeNull());
    await expect.element(field()).toHaveFocus();
  });

  it('opens above its field at the bottom of the screen, on its selected option in view', async () => {
    await page.viewport(600, 500);
    const box = await mount(
      <Select
        label="Size"
        variant="outlined"
        options={options}
        defaultValue="9"
      />,
      'position: absolute; bottom: 20px; left: 40px; width: 240px',
    );
    await userEvent.click(field());
    const popup = await listAtRest();
    // Clear of the label too, which floats on the outline.
    const label = box.querySelector('.label') as HTMLElement;
    expect(popup.bottom).toBeLessThanOrEqual(label.getBoundingClientRect().top);
    await expect
      .element(page.getByRole('option', { name: 'Option 9' }))
      .toBeInViewport();
    await expect
      .element(page.getByRole('option', { name: 'Option 9' }))
      .toHaveFocus();
  });

  it('chooses with the keyboard alone', async () => {
    await mount(<Select label="Size" options={options} />);
    await userEvent.keyboard('{Tab}');
    await expect.element(field()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');
    await expect.element(field()).toHaveTextContent('Option 1');
    await expect.element(field()).toHaveFocus();
    await vi.waitFor(() => expect(list()).toBeNull());
  });

  it('points at the field that a form rejects, and lets a key open it', async () => {
    await mount(
      <form>
        <Select label="Size" name="size" required options={options} />
        <button>Send</button>
      </form>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Send' }));
    expect(document.activeElement?.tagName).toBe('SELECT');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(page.getByRole('option', { name: 'Option 0' }))
      .toHaveFocus();
  });
});

describe('RadioGroup in the browser', () => {
  it('is one stop of the tab order, and the arrow keys move the selection', async () => {
    await mount(
      <RadioGroup aria-label="Size" defaultValue="m">
        <Radio value="s" aria-label="Small" />
        <Radio value="m" aria-label="Medium" />
        <Radio value="l" aria-label="Large" />
      </RadioGroup>,
    );
    await userEvent.keyboard('{Tab}');
    await expect
      .element(page.getByRole('radio', { name: 'Medium' }))
      .toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .element(page.getByRole('radio', { name: 'Large' }))
      .toBeChecked();
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(document.body);
  });

  it('has the measures of Material 3', async () => {
    const box = await mount(
      <RadioGroup aria-label="Size" defaultValue="m">
        <Radio value="m" aria-label="Medium" />
      </RadioGroup>,
      'padding: 40px',
    );
    const widthOf = (selector: string) =>
      (box.querySelector(selector) as HTMLElement).getBoundingClientRect()
        .width;
    await vi.waitFor(() => expect(widthOf('.dot')).toBe(10));
    expect(widthOf('.outline')).toBe(20);
    expect(widthOf('.stateLayer, .state-layer')).toBe(40);
    expect(widthOf('input')).toBe(48);
  });
});

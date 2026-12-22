import './browser.css';
import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { Button, Dialog, Select, TextField } from '../lib/index.js';

/** The real component in Chromium, with the stylesheet: the layout, the focus and the motion are the ones a person meets. */

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

async function mount(ui: React.ReactElement): Promise<void> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  root.render(ui);
  await vi.waitFor(() =>
    expect(container.childElementCount).toBeGreaterThan(0),
  );
}

const Page = ({
  children,
  ...props
}: Partial<React.ComponentProps<typeof Dialog>>) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Dialog
        title="Reset the settings?"
        supportingText="The app goes back to its default settings."
        actions={
          <>
            <Button size="small" variant="text" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button size="small" variant="text" onClick={() => setOpen(false)}>
              Accept
            </Button>
          </>
        }
        {...props}
        open={open}
        onOpenChange={setOpen}
      >
        {children}
      </Dialog>
    </>
  );
};

const dialog = () =>
  document.querySelector<HTMLElement>('[role="dialog"]') as HTMLElement;
const atRest = () =>
  vi.waitFor(() =>
    expect(
      dialog()
        .getAnimations()
        .filter((animation) => animation.playState === 'running'),
    ).toHaveLength(0),
  );
const openDialog = async () => {
  await userEvent.click(page.getByRole('button', { name: 'Open' }));
  await vi.waitFor(() => expect(dialog()).not.toBeNull());
};

describe('Dialog in the browser', () => {
  afterEach(() => {
    for (const { root, container } of mounted.splice(0)) {
      root.unmount();
      container.remove();
    }
    document.documentElement.removeAttribute('data-motion-policy');
  });

  it('has the measures of Material 3 for a basic dialog', async () => {
    await page.viewport(900, 700);
    await mount(<Page />);
    await openDialog();
    await atRest();
    const box = dialog().getBoundingClientRect();
    const style = getComputedStyle(dialog());

    expect(box.width).toBeGreaterThanOrEqual(280);
    expect(box.width).toBeLessThanOrEqual(560);
    expect(box.left + box.width / 2).toBeCloseTo(450, 0);
    expect(box.top + box.height / 2).toBeCloseTo(350, 0);
    expect(style.borderRadius).toBe('28px');
    const title = dialog().querySelector('h2') as HTMLElement;
    expect(title.getBoundingClientRect().left - box.left).toBe(24);
    expect(title.getBoundingClientRect().top - box.top).toBe(24);
    expect(getComputedStyle(title).fontSize).toBe('24px');
    const buttons = Array.from(dialog().querySelectorAll('button'));
    const last = (buttons.at(-1) as HTMLElement).getBoundingClientRect();
    expect(box.right - last.right).toBeCloseTo(24, 0);
    expect(box.bottom - last.bottom).toBeCloseTo(24, 0);
    // The labels, which are all that shows of the text buttons.
    expect(last.height).toBe(40);
    const [cancel, accept] = Array.from(
      dialog().querySelectorAll('.actions .label'),
      (label) => label.getBoundingClientRect(),
    );
    expect(box.right - accept.right).toBeCloseTo(40, 0);
    expect(accept.left - cancel.right).toBeCloseTo(40, 0);
  });

  it('keeps its headline and its actions in view when its content is taller than the screen', async () => {
    await page.viewport(400, 500);
    await mount(
      <Page>
        <div style={{ height: 2000 }}>Tall</div>
      </Page>,
    );
    await openDialog();
    await atRest();
    const box = dialog().getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(24);
    expect(box.bottom).toBeLessThanOrEqual(476);
    const content = dialog().querySelector('.content') as HTMLElement;
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    await expect
      .element(page.getByRole('button', { name: 'Accept' }))
      .toBeInViewport();
  });

  it('covers the screen in its full-screen variant', async () => {
    await page.viewport(400, 600);
    await mount(<Page variant="full-screen" />);
    await openDialog();
    await atRest();
    const box = dialog().getBoundingClientRect();
    expect([box.left, box.top, box.width, box.height]).toEqual([
      0, 0, 400, 600,
    ]);
    const header = dialog().querySelector('.header') as HTMLElement;
    expect(header.getBoundingClientRect().height).toBe(56);
    // The close icon is as strong as the headline beside it, and 24px from the edge.
    const icon = header.querySelector('button svg') as SVGElement;
    const title = header.querySelector('.title') as HTMLElement;
    expect(getComputedStyle(icon).color).toBe(getComputedStyle(title).color);
    expect(icon.getBoundingClientRect().left).toBe(24);
    expect(icon.getBoundingClientRect().width).toBe(24);
  });

  it('keeps the Tab key inside, and gives the focus back after Escape', async () => {
    await mount(
      <Page>
        <TextField label="Reason" />
      </Page>,
    );
    await openDialog();
    for (let press = 0; press < 5; press += 1) {
      await userEvent.keyboard('{Tab}');
      const active = document.activeElement;
      expect(active === document.body || dialog().contains(active)).toBe(true);
    }
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement?.textContent).toContain('Open');
    await vi.waitFor(() => expect(dialog()).toBeNull());
  });

  it('shows the list of a Select it holds over its edge, and stays open when Escape closes the list', async () => {
    await mount(
      <Page>
        <Select
          label="Country"
          options={['Belgium', 'France', 'Italy', 'Spain'].map((label) => ({
            value: label,
            label,
          }))}
        />
      </Page>,
    );
    await openDialog();
    await atRest();
    await userEvent.click(page.getByRole('combobox', { name: 'Country' }));
    await expect
      .element(page.getByRole('option', { name: 'Spain' }))
      .toBeVisible();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() =>
      expect(document.querySelector('[role="listbox"]')).toBeNull(),
    );
    expect(dialog()).not.toBeNull();

    await userEvent.click(page.getByRole('combobox', { name: 'Country' }));
    await userEvent.click(page.getByRole('option', { name: 'Spain' }));
    await expect
      .element(page.getByRole('combobox', { name: 'Country' }))
      .toHaveTextContent('Spain');
    expect(dialog()).not.toBeNull();
  });

  it('opens and closes at once under reduced motion', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await mount(<Page />);
    await openDialog();
    expect(getComputedStyle(dialog()).opacity).toBe('1');
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(dialog()).toBeNull(), { timeout: 100 });
  });
});

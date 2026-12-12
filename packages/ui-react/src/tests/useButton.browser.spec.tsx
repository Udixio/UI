import './browser.css';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { iAdd } from '@udixio/icons-rounded-400/add';
import {
  Button,
  Icon,
  type ReactButtonProps,
  useButton,
} from '../lib/index.js';

/**
 * An app-owned template over `useButton`, in Chromium with the stylesheet: the reordered parts are laid out as a reader
 * sees them, with the package's styles.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

async function mount(ui: React.ReactElement): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
    root.render(ui);
  });
  return container;
}

afterEach(() => {
  for (const { root, container } of mounted.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

const IconAfterLabel = (props: ReactButtonProps) => {
  const button = useButton(props);
  if (!button.hasVisibleLabel || button.root.element !== 'button') return null;
  return (
    <button {...button.root.props}>
      <span className={button.styles.label}>{button.content}</span>
      {button.icon && (
        <Icon icon={button.icon} className={button.styles.icon} />
      )}
    </button>
  );
};

describe('useButton in an app-owned template, in the browser', () => {
  it('lays the icon out after the label, where Button puts it before', async () => {
    const container = await mount(
      <>
        <Button label="Add" icon={iAdd} />
        <IconAfterLabel label="Add" icon={iAdd} />
      </>,
    );
    const [packaged, owned] = Array.from(container.querySelectorAll('button'));
    const x = (button: HTMLElement, part: string) =>
      button.querySelector<HTMLElement>(part)!.getBoundingClientRect().left;

    expect(x(packaged, '.icon')).toBeLessThan(x(packaged, '.label'));
    expect(x(owned, '.icon')).toBeGreaterThan(x(owned, '.label'));
  });

  it("keeps the package's look: the same height, radius and colours as Button", async () => {
    const container = await mount(
      <>
        <Button label="Add" icon={iAdd} />
        <IconAfterLabel label="Add" icon={iAdd} />
      </>,
    );
    const [packaged, owned] = Array.from(
      container.querySelectorAll('button'),
    ).map((button) => getComputedStyle(button));
    for (const property of [
      'height',
      'borderRadius',
      'backgroundColor',
      'color',
    ] as const) {
      expect(owned[property]).toBe(packaged[property]);
    }
  });

  it('toggles on a real click', async () => {
    const container = await mount(<IconAfterLabel label="Bold" toggleable />);
    const button = container.querySelector('button')!;

    await act(async () => {
      button.click();
    });

    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
});

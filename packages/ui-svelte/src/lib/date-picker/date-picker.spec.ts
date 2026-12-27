import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { flushSync, mount, unmount } from 'svelte';
import DatePicker from './DatePicker.svelte';
import type { SvelteDatePickerProps } from './date-picker.types';

const playMonthTransition = vi.hoisted(() => vi.fn());

vi.mock('@udixio/core/dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@udixio/core/dom')>()),
  createMonthTransitionController: () => ({
    play: playMonthTransition,
    destroy: vi.fn(),
  }),
}));

describe('DatePicker', () => {
  afterEach(() => {
    cleanup();
    playMonthTransition.mockClear();
  });

  it('plays the change of month once, in the direction of navigation', async () => {
    render(DatePicker, { props: { value: new Date(2024, 5, 10) } });
    playMonthTransition.mockClear();

    await fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(playMonthTransition.mock.calls).toEqual([[1]]);

    playMonthTransition.mockClear();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Previous month' }),
    );
    expect(playMonthTransition.mock.calls).toEqual([[-1]]);
  });

  it('renders a grid and reports a day selection', async () => {
    const onChange = vi.fn();
    render(DatePicker, { props: { onChange, value: new Date(2026, 8, 1) } });
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const day = document.querySelector('[data-date]') as HTMLElement;
    expect(day).toBeTruthy();
    await fireEvent.click(day);
    expect(onChange).toHaveBeenCalled();
  });

  it('follows each of the keys pressed before the page renders again', () => {
    render(DatePicker, { props: { value: new Date(2024, 5, 29) } });
    const day = (date: Date) =>
      document.querySelector<HTMLElement>(
        `[data-date="${date.toDateString()}"]`,
      );
    day(new Date(2024, 5, 29))?.focus();

    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight'])
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );

    expect(document.activeElement).toBe(day(new Date(2024, 6, 2)));
  });

  it('does not take the focus back from what was focused after a day was chosen', async () => {
    render(DatePicker, { props: { defaultValue: new Date(2024, 5, 10) } });
    const next = document.body.appendChild(document.createElement('button'));
    const day = document.querySelector<HTMLElement>(
      `[data-date="${new Date(2024, 5, 15).toDateString()}"]`,
    );

    day?.click();
    expect(day).toHaveFocus();
    next.focus();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );

    expect(next).toHaveFocus();
    next.remove();
  });

  it('colours the month and the years that are not shown as plain text', async () => {
    // jsdom does not implement scrollIntoView, which the year list calls when it opens.
    HTMLElement.prototype.scrollIntoView ??= () => undefined;
    render(DatePicker, {
      props: { value: new Date(2024, 5, 1), locale: 'en-US' },
    });
    const month = screen.getByRole('button', { name: /June 2024/ });
    expect(month).toHaveClass(
      'text-label-large',
      'font-bold',
      'capitalize',
      'text-on-surface',
    );
    expect(month).not.toHaveClass('text-primary');

    await fireEvent.click(month);
    // By text: a query by role computes the name of each of the 200 years, which takes seconds in jsdom.
    const otherYear = screen.getByText('2023').closest('button');
    expect(otherYear).toHaveClass('text-on-surface');
    expect(otherYear).not.toHaveClass('text-primary');
    const [, shownYear] = screen.getAllByText('2024');
    expect(shownYear.closest('button')).toHaveClass('bg-primary', 'text-on-primary');
  });

  describe('first render', () => {
    // `locale="default"` resolves through Intl to the runtime's locale: this stands in for a
    // server or a browser running with another one.
    function firstRender(props: SvelteDatePickerProps, runtimeLocale: string) {
      const RealDateTimeFormat = Intl.DateTimeFormat;
      const spy = vi
        .spyOn(Intl, 'DateTimeFormat')
        .mockImplementation(function (
          locales?: string | string[],
          options?: Intl.DateTimeFormatOptions,
        ) {
          return new RealDateTimeFormat(
            locales === 'default' ? runtimeLocale : locales,
            options,
          );
        } as typeof Intl.DateTimeFormat);
      const target = document.createElement('div');
      document.body.append(target);
      try {
        // mount() does not flush effects: the DOM read before flushSync() is the first render,
        // the one a server produces and the browser must hydrate.
        const component = mount(DatePicker, { target, props });
        const first = {
          html: target.innerHTML,
          gridLabel: target.querySelector('[role="grid"]')?.getAttribute('aria-label') ?? null,
          weekDays: Array.from(target.querySelectorAll('[role="columnheader"]'), (header) => header.textContent?.trim() ?? ''),
        };
        flushSync();
        unmount(component);
        return first;
      } finally {
        spy.mockRestore();
        target.remove();
      }
    }

    it('renders no month name, weekday letter or day before mount, whatever the clock and locale', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 10, 17));
      const server = firstRender({}, 'fr-FR');
      vi.setSystemTime(new Date(2027, 2, 3));
      const browser = firstRender({}, 'en-US');
      vi.useRealTimers();

      expect(server.html).not.toContain('data-date');
      expect(server.gridLabel).toBeNull();
      expect(server.weekDays).toEqual(['', '', '', '', '', '', '']);
      expect(browser).toEqual(server);
    });

    it('renders the pinned view identically whatever the clock, without today marker', () => {
      const props = { value: new Date(2026, 10, 17), locale: 'en-US' };
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 10, 17));
      const server = firstRender(props, 'fr-FR');
      expect(server.html).toContain('November 2026');
      expect(server.html).toContain('data-date');
      expect(server.html).not.toContain('aria-current');

      vi.setSystemTime(new Date(2027, 2, 3));
      const browser = firstRender(props, 'en-US');
      vi.useRealTimers();

      expect(browser).toEqual(server);
    });
  });
});

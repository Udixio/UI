// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createYearsKeyboardController } from './date-picker-years.js';

const press = (key: string) =>
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
const shown = () => document.activeElement?.textContent;

describe('createYearsKeyboardController', () => {
  let controller: { destroy(): void };
  let container: HTMLElement;
  let trigger: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="trigger">June 2024</button>
      <div id="years" style="display: grid; grid-template-columns: 1fr 1fr 1fr">
        ${[2020, 2021, 2022, 2023, 2024, 2025, 2026]
          .map(
            (year) =>
              `<button data-selected="${year === 2024}">${year}</button>`,
          )
          .join('')}
      </div>
    `;
    container = document.getElementById('years') as HTMLElement;
    trigger = document.getElementById('trigger') as HTMLElement;
    controller = createYearsKeyboardController({
      container,
      trigger: () => trigger,
    });
  });
  afterEach(() => controller.destroy());

  it('has the shown year as its only tab stop, and as the current one', () => {
    const stops = Array.from(container.querySelectorAll('button')).filter(
      (year) => year.tabIndex === 0,
    );
    expect(stops.map((year) => year.textContent)).toEqual(['2024']);
    expect(stops[0]?.getAttribute('aria-current')).toBe('true');
  });

  it('moves by one year, by one row and to both ends', () => {
    container.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    press('ArrowRight');
    expect(shown()).toBe('2025');
    press('ArrowLeft');
    press('ArrowUp');
    expect(shown()).toBe('2021');
    press('ArrowUp');
    expect(shown()).toBe('2021');
    press('ArrowDown');
    expect(shown()).toBe('2024');
    press('End');
    expect(shown()).toBe('2026');
    press('Home');
    expect(shown()).toBe('2020');
  });

  it('gives the focus to its trigger once a year is chosen', () => {
    container.querySelector<HTMLElement>('[tabindex="0"]')?.click();
    expect(document.activeElement).toBe(trigger);
  });
});

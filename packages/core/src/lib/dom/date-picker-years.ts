import { resolveInlineKey } from './direction.js';

export interface YearsKeyboardControllerOptions {
  /** The scrollable grid of year buttons; `data-selected="true"` is on the button of the shown year, or around it. */
  container: HTMLElement;
  /** The button that opens the years. It takes the focus once a year is chosen, because the years then go away. */
  trigger: () => HTMLElement | null | undefined;
}

/**
 * Makes the hundreds of years of a calendar one tab stop: the arrows move the focus by one year or by one row, Home and End go to the
 * first and the last year. The shown year is scrolled into view, and exposed as the current one.
 */
export function createYearsKeyboardController({
  container,
  trigger,
}: YearsKeyboardControllerOptions): { destroy(): void } {
  const years = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('button'));
  const columns = () =>
    getComputedStyle(container).gridTemplateColumns.split(' ').length;

  const setTabStop = (stop: HTMLElement | undefined) => {
    for (const year of years()) year.tabIndex = year === stop ? 0 : -1;
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const all = years();
    const current = all.indexOf(event.target as HTMLButtonElement);
    if (current < 0) return;
    let next: number;
    switch (resolveInlineKey(event.key, container)) {
      case 'ArrowLeft':
        next = current - 1;
        break;
      case 'ArrowRight':
        next = current + 1;
        break;
      case 'ArrowUp':
        next = current - columns();
        break;
      case 'ArrowDown':
        next = current + columns();
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = all.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    all[next]?.focus();
  };
  const handleFocusIn = (event: FocusEvent) =>
    setTabStop(event.target as HTMLElement);
  const handleClick = (event: MouseEvent) => {
    if ((event.target as Element).closest('button')) trigger()?.focus();
  };

  const marked = container.querySelector<HTMLElement>('[data-selected="true"]');
  const selected = marked?.closest('button') ?? marked?.querySelector('button');
  selected?.setAttribute('aria-current', 'true');
  selected?.scrollIntoView?.({ block: 'center' });
  setTabStop(selected ?? years()[0]);

  container.addEventListener('keydown', handleKeyDown);
  container.addEventListener('focusin', handleFocusIn);
  container.addEventListener('click', handleClick);

  return {
    destroy() {
      container.removeEventListener('keydown', handleKeyDown);
      container.removeEventListener('focusin', handleFocusIn);
      container.removeEventListener('click', handleClick);
    },
  };
}

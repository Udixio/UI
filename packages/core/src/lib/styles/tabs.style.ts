import { TabsInterface } from '../interfaces';
import { type ClassNameComponent, cx, defaultClassNames } from '../utils';

const tabsConfig: ClassNameComponent<TabsInterface> = ({
  scrollable,
  variant,
}) => ({
  // The row holds the scrolling tab list and, when it can scroll, a button on each side of it, so its border runs under them too.
  // The fade reads the inline direction, and the one length it fades on each side that hides tabs; the controller sets the sides.
  tabs: cx(
    'flex border-b border-surface-container-highest',
    scrollable &&
      '[--scroll-fade-direction:to_right] rtl:[--scroll-fade-direction:to_left]',
    scrollable &&
      '[--scroll-fade-length:calc(var(--spacing)*8)] data-[overflow-start]:[--scroll-fade-start:var(--scroll-fade-length)] data-[overflow-end]:[--scroll-fade-end:var(--scroll-fade-length)]',
  ),
  // No background: the tabs show the surface they sit on (Material's container is `surface`, the page's own colour),
  // so a row of tabs on a coloured section or a card keeps that colour. A background goes through `className`.
  viewport: cx(
    'relative flex min-w-0 flex-1',
    scrollable &&
      'overflow-x-auto overflow-y-hidden scroll-fade [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  ),
  indicator: cx(
    // A system colour, as forced colours repaint every other background with the canvas.
    'absolute left-0 bottom-0 bg-primary pointer-events-none forced-colors:bg-[Highlight]',
    variant === 'primary' && 'h-[3px] rounded-t',
    variant === 'secondary' && 'h-0.5',
  ),
  // A button shows on the side the row overflows, and only with a fine pointer: a touch screen scrolls by swiping.
  scrollButtonStart: cx(
    'hidden self-center rtl:rotate-180 pointer-fine:[[data-overflow-start]_&]:inline-flex',
  ),
  scrollButtonEnd: cx(
    'hidden self-center rtl:rotate-180 pointer-fine:[[data-overflow-end]_&]:inline-flex',
  ),
});

export const tabsStyle = defaultClassNames<TabsInterface>('tabs', tabsConfig);

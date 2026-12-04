import { describe, expect, it } from 'vitest';
import { tabsStyle } from './tabs.style';

describe('tabs container', () => {
  it.each(['primary', 'secondary'] as const)(
    '%s tabs impose no background on the section they sit on',
    (variant) => {
      const tokens = tabsStyle({ variant, scrollable: false } as Parameters<
        typeof tabsStyle
      >[0]).tabs.split(/\s+/);
      expect(tokens.filter((token) => token.startsWith('bg-'))).toEqual([]);
    },
  );
});

describe('tabs scroll affordance', () => {
  const styleOf = (scrollable: boolean) =>
    tabsStyle({ variant: 'primary', scrollable } as Parameters<
      typeof tabsStyle
    >[0]);

  it('gives a scrollable row a scrolling tab list that fades its edges', () => {
    const { viewport } = styleOf(true);
    expect(viewport).toContain('overflow-x-auto');
    expect(viewport).toContain('scroll-fade');
  });

  it('keeps a row that fits free of any scrolling or fade', () => {
    const { viewport, tabs } = styleOf(false);
    expect(viewport).not.toContain('overflow-x-auto');
    expect(viewport).not.toContain('scroll-fade');
    expect(tabs).not.toContain('--scroll-fade');
  });

  it('reads the inline direction from the row, and one faded length that each overflowing side uses', () => {
    const { tabs } = styleOf(true);
    expect(tabs).toContain('[--scroll-fade-direction:to_right]');
    expect(tabs).toContain('rtl:[--scroll-fade-direction:to_left]');
    expect(tabs).toContain('[--scroll-fade-length:calc(var(--spacing)*8)]');
    expect(tabs).toContain(
      'data-[overflow-start]:[--scroll-fade-start:var(--scroll-fade-length)]',
    );
    expect(tabs).toContain(
      'data-[overflow-end]:[--scroll-fade-end:var(--scroll-fade-length)]',
    );
  });

  it('shows each scroll button only on the side that hides tabs, and only with a fine pointer', () => {
    const { scrollButtonStart, scrollButtonEnd } = styleOf(true);
    expect(scrollButtonStart).toContain('hidden');
    expect(scrollButtonStart).toContain(
      'pointer-fine:[[data-overflow-start]_&]:inline-flex',
    );
    expect(scrollButtonEnd).toContain('hidden');
    expect(scrollButtonEnd).toContain(
      'pointer-fine:[[data-overflow-end]_&]:inline-flex',
    );
  });

  it('turns the chevron of each scroll button around in RTL', () => {
    const { scrollButtonStart, scrollButtonEnd } = styleOf(true);
    expect(scrollButtonStart).toContain('rtl:rotate-180');
    expect(scrollButtonEnd).toContain('rtl:rotate-180');
  });
});

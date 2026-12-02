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

/**
 * `Context.temp` runs a callback under temporary options. It can be entered
 * from inside another temporary call (the Udixio variant mirrors the mode from
 * within `minContrastTone`), so leaving the inner call must give back the
 * outer call's options, not the base ones, and leaving on a throw must too.
 */
import { describe, expect, it } from 'vitest';

import { loader } from '../src/index.js';
import { Variants } from '../src/variant/variants/index.js';

const createContext = async () => {
  const theme = await loader(
    { sourceColor: '#6750A4', variant: Variants.TonalSpot, isDark: false },
    false,
  );
  return theme.context;
};

describe('Context.temp', () => {
  it('keeps the outer temporary options after a nested call returns', async () => {
    const ctx = await createContext();

    ctx.temp({ isDark: true }, () => {
      ctx.temp({ contrastLevel: 1 }, () => {
        expect(ctx.isDark).toBe(true);
        expect(ctx.contrastLevel).toBe(1);
      });

      // The inner call is over: the outer `isDark` must still be in effect.
      expect(ctx.isDark).toBe(true);
      expect(ctx.contrastLevel).toBe(0);
    });

    // Back at the base options once the outer call is over.
    expect(ctx.isDark).toBe(false);
    expect(ctx.contrastLevel).toBe(0);
  });

  it('restores the outer temporary options when the inner call throws', async () => {
    const ctx = await createContext();

    ctx.temp({ isDark: true }, () => {
      expect(() =>
        ctx.temp({ isDark: false }, () => {
          throw new Error('inner');
        }),
      ).toThrow('inner');

      expect(ctx.isDark).toBe(true);
    });

    expect(ctx.isDark).toBe(false);
  });

  it('restores the base options when the callback throws', async () => {
    const ctx = await createContext();

    expect(() =>
      ctx.temp({ isDark: true }, () => {
        throw new Error('outer');
      }),
    ).toThrow('outer');

    expect(ctx.isDark).toBe(false);
  });

  it('restores the outer temporary options when an outer call throws after a nested one', async () => {
    const ctx = await createContext();

    expect(() =>
      ctx.temp({ isDark: true }, () => {
        ctx.temp({ contrastLevel: 1 }, () => undefined);
        expect(ctx.isDark).toBe(true);
        throw new Error('outer');
      }),
    ).toThrow('outer');

    expect(ctx.isDark).toBe(false);
    expect(ctx.contrastLevel).toBe(0);
  });
});

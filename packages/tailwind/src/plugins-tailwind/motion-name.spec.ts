import { describe, expect, it } from 'vitest';
import { buildCss as build } from '../test-support/compile-plugin';
import { MOTION_VARIABLE_WORDS } from './motion-name';

describe('motion-<trigger>-[name] and motion-<trigger>-none', () => {
  it.each(MOTION_VARIABLE_WORDS)(
    'motion-%s-[name] sets --udx-motion-%s to the named motion',
    async (word) => {
      const css = await build([`motion-${word}-[fade]`]);
      expect(css).toMatch(
        new RegExp(
          `\\.motion-${word}-\\\\\\[fade\\\\\\]\\s*\\{\\s*--udx-motion-${word}: fade;`,
        ),
      );
    },
  );

  it.each(MOTION_VARIABLE_WORDS)(
    'motion-%s-none sets --udx-motion-%s to none',
    async (word) => {
      const css = await build([`motion-${word}-none`]);
      expect(css).toMatch(
        new RegExp(
          `\\.motion-${word}-none\\s*\\{\\s*--udx-motion-${word}: none;`,
        ),
      );
    },
  );

  it('applies a trigger utility under a breakpoint variant', async () => {
    const css = await build(['md:motion-in-view-none']);
    expect(css).toMatch(
      /@media \(width >= 48rem\)\s*\{\s*\.md\\:motion-in-view-none\s*\{\s*--udx-motion-in-view: none;/,
    );
  });

  it('sets --udx-motion-layout to none', async () => {
    const css = await build(['motion-layout-none']);
    expect(css).toMatch(
      /\.motion-layout-none\s*\{\s*--udx-motion-layout: none;/,
    );
  });

  it('takes no bracketed name for the layout, which is not a utility', async () => {
    const css = await build(['motion-layout-[fade]']);
    expect(css).not.toContain('--udx-motion-layout');
  });

  it('takes no bare name for a trigger, which is not a utility', async () => {
    const css = await build(['motion-enter']);
    expect(css).not.toContain('--udx-motion-');
  });
});

describe('motion-[name] and motion-none', () => {
  it('sets --udx-motion to the named motion', async () => {
    const css = await build(['motion-[fade-on-view]']);
    expect(css).toMatch(
      /\.motion-\\\[fade-on-view\\\]\s*\{\s*--udx-motion: fade-on-view;/,
    );
  });

  it('sets --udx-motion to none', async () => {
    const css = await build(['motion-none']);
    expect(css).toMatch(/\.motion-none\s*\{\s*--udx-motion: none;/);
  });

  it('applies under a breakpoint variant', async () => {
    const css = await build(['md:motion-[fade]']);
    expect(css).toMatch(
      /@media \(width >= 48rem\)\s*\{\s*\.md\\:motion-\\\[fade\\\]\s*\{\s*--udx-motion: fade;/,
    );
  });

  it('applies under a state variant', async () => {
    const css = await build(['hover:motion-none']);
    expect(css).toMatch(
      /\.hover\\:motion-none:hover\s*\{\s*--udx-motion: none;/,
    );
  });

  it('takes only the bracketed or none form, a bare name is not a utility', async () => {
    const css = await build(['motion-fade']);
    expect(css).not.toContain('--udx-motion');
  });

  it('takes no name from motion-reduce or motion-safe, which are variants', async () => {
    const css = await build(['motion-reduce', 'motion-safe']);
    expect(css).not.toContain('--udx-motion');
  });
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildCss as build } from '../test-support/compile-plugin';

const PLUGIN_OFF = '@import "tailwindcss";';

describe('motion-reduce follows the system setting and the document policy', () => {
  it('applies under the reduce media query', async () => {
    const css = await build(['motion-reduce:hidden']);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.motion-reduce\\:hidden\s*\{\s*display: none;/,
    );
  });

  it('applies to the policy attribute, with no specificity of its own', async () => {
    const css = await build(['motion-reduce:hidden']);
    expect(css).toContain(
      '.motion-reduce\\:hidden:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *) {',
    );
  });

  it('keeps the policy branch under a state variant', async () => {
    const css = await build(['motion-reduce:hover:opacity-50']);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*@media \(hover: hover\)\s*\{\s*\.motion-reduce\\:hover\\:opacity-50:hover/,
    );
    expect(css).toContain(
      '.motion-reduce\\:hover\\:opacity-50:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *):hover {',
    );
  });

  it('combines with a group variant', async () => {
    const css = await build(['group-hover:motion-reduce:opacity-25']);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.group-hover\\:motion-reduce\\:opacity-25:is\(:where\(\.group\):hover \*\)/,
    );
    expect(css).toContain(
      '.group-hover\\:motion-reduce\\:opacity-25:is(:where(.group):hover *):where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *) {',
    );
  });

  it('combines with a breakpoint', async () => {
    const css = await build(['md:motion-reduce:block']);
    expect(css).toMatch(
      /@media \(width >= 48rem\)\s*\{\s*@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.md\\:motion-reduce\\:block/,
    );
    expect(css).toContain(
      '.md\\:motion-reduce\\:block:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *) {',
    );
  });
});

describe('motion-safe applies only when neither the system nor the policy reduces motion', () => {
  it('nests the negated policy branch under the no-preference media query', async () => {
    const css = await build(['motion-safe:animate-spin']);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.motion-safe\\:animate-spin:not\(:where\(html\[data-motion-policy=reduce\], html\[data-motion-policy=reduce\] \*\)\)\s*\{\s*animation: var\(--animate-spin\);/,
    );
  });

  it('has no rule that ignores the policy', async () => {
    const css = await build(['motion-safe:animate-spin']);
    expect(css).not.toMatch(/\.motion-safe\\:animate-spin\s*\{/);
  });
});

describe('a variant of the project replaces the plugin one', () => {
  it.each([
    [
      'declared before the plugin',
      '@import "tailwindcss";\n@custom-variant motion-reduce (&:where(.user-reduce, .user-reduce *));\n@plugin "@udixio/tailwind";',
    ],
    [
      'declared after the plugin',
      '@import "tailwindcss";\n@plugin "@udixio/tailwind";\n@custom-variant motion-reduce (&:where(.user-reduce, .user-reduce *));',
    ],
  ])('wins when %s', async (_, source) => {
    const css = await build(['motion-reduce:hidden'], source);
    expect(css).toContain('.user-reduce');
    expect(css).not.toContain('data-motion-policy');
    expect(css).not.toContain('prefers-reduced-motion');
  });
});

describe('not-motion-reduce and not-motion-safe', () => {
  it('not-motion-reduce is the motion-safe rule', async () => {
    const css = await build(['not-motion-reduce:block']);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.not-motion-reduce\\:block:not\(:where\(html\[data-motion-policy=reduce\], html\[data-motion-policy=reduce\] \*\)\)\s*\{\s*display: block;/,
    );
  });

  it('not-motion-safe is the motion-reduce rule', async () => {
    const css = await build(['not-motion-safe:block']);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.not-motion-safe\\:block\s*\{\s*display: block;/,
    );
    expect(css).toContain(
      '.not-motion-safe\\:block:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *) {',
    );
  });

  it('stacks with other variants', async () => {
    const css = await build([
      'not-motion-reduce:hover:block',
      'hover:not-motion-reduce:block',
    ]);
    expect(css).toContain(
      '.not-motion-reduce\\:hover\\:block:not(:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *)):hover {',
    );
    expect(css).toContain(
      '.hover\\:not-motion-reduce\\:block:hover:not(:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *)) {',
    );
  });

  it('leaves the other not- variants as Tailwind compiles them', async () => {
    const candidates = ['not-hover:block', 'not-dark:block', 'not-md:block'];
    expect(await build(candidates)).toBe(await build(candidates, PLUGIN_OFF));
  });
});

describe('the not- forms sort after the other variants', () => {
  it('sorts not-motion-reduce after md:, so the not- form wins a tie', async () => {
    const css = await build(['not-motion-reduce:p-1', 'md:p-2']);
    expect(css.indexOf('.not-motion-reduce\\:p-1')).toBeGreaterThan(
      css.indexOf('.md\\:p-2'),
    );
  });

  it('sorts not-motion-reduce after dark: and forced-colors: too', async () => {
    const css = await build([
      'not-motion-reduce:p-1',
      'dark:p-2',
      'forced-colors:p-3',
    ]);
    const notReduce = css.indexOf('.not-motion-reduce\\:p-1');
    expect(notReduce).toBeGreaterThan(css.indexOf('.dark\\:p-2'));
    expect(notReduce).toBeGreaterThan(css.indexOf('.forced-colors\\:p-3'));
  });

  it("keeps Tailwind's own not- variants before md:", async () => {
    const css = await build(['not-dark:p-1', 'md:p-2'], PLUGIN_OFF);
    expect(css.indexOf('.not-dark\\:p-1')).toBeLessThan(
      css.indexOf('.md\\:p-2'),
    );
  });
});

describe('redefining one of the four names', () => {
  it('leaves the other three on the policy', async () => {
    const css = await build(
      [
        'motion-safe:hidden',
        'not-motion-reduce:block',
        'not-motion-safe:block',
      ],
      '@import "tailwindcss";\n@custom-variant motion-reduce (&:where(.user-reduce, .user-reduce *));\n@plugin "@udixio/tailwind";',
    );
    expect(css).toContain(
      '.motion-safe\\:hidden:not(:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *))',
    );
    expect(css).toContain(
      '.not-motion-reduce\\:block:not(:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *))',
    );
    expect(css).toContain(
      '.not-motion-safe\\:block:where(html[data-motion-policy=reduce], html[data-motion-policy=reduce] *)',
    );
  });
});

describe('the policy attribute is the one motion.css reads', () => {
  it('names the attribute and value that the stylesheet of @udixio/motion selects', async () => {
    const css = await build(['motion-reduce:hidden']);
    const plugin = new Set(
      [...css.matchAll(/\[data-motion-policy=[^\]]+\]/g)].map(
        ([selector]) => selector,
      ),
    );
    const stylesheet = readFileSync(
      fileURLToPath(
        new URL('../../../motion/public/motion.css', import.meta.url),
      ),
      'utf8',
    );
    const read = new Set(
      [
        ...stylesheet.matchAll(/\[data-motion-policy=(['"]?)([^\]'"]+)\1\]/g),
      ].map(([, , value]) => '[data-motion-policy=' + value + ']'),
    );
    expect([...read].sort()).toEqual([...plugin].sort());
  });
});

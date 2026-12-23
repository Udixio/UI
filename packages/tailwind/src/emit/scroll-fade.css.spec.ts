import { describe, expect, it } from 'vitest';
import { buildResolvedCss } from './test-utils';
import { scrollFadeCss } from './scroll-fade.css';

describe('scrollFadeCss', () => {
  it('emits a scroll-fade utility that masks the inline edges from the custom properties it reads', async () => {
    const resolved = await buildResolvedCss(scrollFadeCss(), ['scroll-fade']);
    expect(resolved).toMatch(/\.scroll-fade\s*\{/);
    expect(resolved).toContain('mask-image');
    expect(resolved).toContain('var(--scroll-fade-direction, to right)');
    expect(resolved).toContain('var(--scroll-fade-start, 0px)');
    expect(resolved).toContain('var(--scroll-fade-end, 0px)');
  });
});

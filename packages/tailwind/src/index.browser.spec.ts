import { loader, Variants } from '@udixio/theme';
import { describe, expect, it } from 'vitest';
import { defineConfig, generateStaticThemeCss } from './index.browser';

describe('browser entry', () => {
  it('generates the static theme CSS from a browser-build config', async () => {
    const css = await generateStaticThemeCss(
      defineConfig({ sourceColor: '#6750A4' }),
    );
    expect(css).toContain('@theme {');
    expect(css).toContain('--color-primary:');
    expect(css).toContain('@plugin "@udixio/tailwind";');
  });

  it('uses the Udixio variant when the option is left out', async () => {
    const api = await loader(defineConfig({ sourceColor: '#6750A4' }), false);

    expect(api.context.variant).toBe(Variants.Udixio);
  });

  it('refuses a variant that does not exist, instead of taking the default of the engine', () => {
    const { Fidelity } = Variants as typeof Variants & { Fidelity: never };

    expect(() =>
      defineConfig({ sourceColor: '#6750A4', variant: Fidelity }),
    ).toThrow(/`variant` is undefined.*Variants\.Udixio/);
  });
});

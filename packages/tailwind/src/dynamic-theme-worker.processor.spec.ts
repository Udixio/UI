import { describe, expect, it } from 'vitest';
import {
  FontPlugin,
  loader,
  serializeThemeContext,
  Variants,
} from '@udixio/theme';
import { TailwindPlugin } from './browser/tailwind.plugin';
import { DynamicThemeWorkerProcessor } from './dynamic-theme-worker.processor';

const toneByMode = { light: 30, dark: 80 };

const snapshotOf = async (isDark: boolean) =>
  serializeThemeContext(
    await loader(
      {
        sourceColor: '#6750A4',
        variant: Variants.Udixio,
        isDark,
        colors: ({ context }) => ({
          primary: (color) =>
            color.afterResolution((resolved) =>
              resolved.withTone(
                context.isDark ? toneByMode.dark : toneByMode.light,
              ),
            ),
        }),
        plugins: [new FontPlugin({}), new TailwindPlugin({ ssr: true })],
      },
      false,
    ),
  );

const colorIn = (css: string, name: string) =>
  css.match(new RegExp(`--udx-${name}: (#[0-9a-f]{6});`))?.[1];

describe('the CSS of a color configured for each mode', () => {
  it('is the same whichever mode the page is in', async () => {
    const read = async (isDark: boolean) => {
      const css = await new DynamicThemeWorkerProcessor().process({
        id: 1,
        snapshot: await snapshotOf(isDark),
        tailwindOptions: {},
        fontOptions: {},
      });
      return [colorIn(css, 'light-primary'), colorIn(css, 'dark-primary')];
    };
    const [light, dark] = await read(false);
    expect(light).toMatch(/^#/);
    expect(light).not.toBe(dark);
    expect(await read(true)).toEqual([light, dark]);
  });
});

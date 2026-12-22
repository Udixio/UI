import { generateDocTheme } from './doc-theme';
// @vitest-environment node
import { chromium, firefox, webkit } from 'playwright';
import { compile } from '@tailwindcss/node';
import { readFileSync } from 'node:fs';
import { getSwitchHandleTranslate } from '../../core/src/lib/behaviors/switch.behavior';
import { switchStyle } from '../../core/src/lib/styles/switch.style';
import { build as viteBuild } from 'vite';
import { createServer } from 'vite';
import ts from 'typescript';
import { angularJitApplicationTransform } from '@angular/compiler-cli';
import { beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { motionBrowsers } from './motion-browsers.mjs';

let markup: string;
let client: string;
let css: string;
beforeAll(async () => {
  expect(typeof window).toBe('undefined');
  expect(typeof document).toBe('undefined');
  const angularProgram = ts.createProgram(
    [
      resolve(__dirname, '../../ui-angular/tests/fixtures/switch-hydration.ts'),
      resolve(
        __dirname,
        '../../ui-angular/tests/fixtures/switch-hydration-client.ts',
      ),
      resolve(__dirname, '../../../apps/doc/tests/switch-hydration-server.ts'),
    ],
    {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      experimentalDecorators: true,
      customConditions: ['development'],
      skipLibCheck: true,
    },
  );
  const angularTransform = {
    name: 'angular-jit-decorators',
    enforce: 'pre' as const,
    transform(_code: string, id: string) {
      if (!id.includes('/packages/ui-angular/') || !id.endsWith('.ts')) return;
      const source = angularProgram.getSourceFile(id);
      if (!source) throw new Error(`Missing Angular source: ${id}`);
      let output = '';
      angularProgram.emit(
        source,
        (name, text) => {
          if (name.endsWith('.js')) output = text;
        },
        undefined,
        false,
        { before: [angularJitApplicationTransform(angularProgram)] },
      );
      return output;
    },
  };
  const server = await createServer({
    configFile: false,
    root: resolve(__dirname, '../../../apps/doc'),
    logLevel: 'error',
    plugins: [angularTransform],
    resolve: { conditions: ['development'] },
    server: { middlewareMode: true },
    appType: 'custom',
  });
  try {
    const { renderFixture } = await server.ssrLoadModule(
      '/tests/switch-hydration-server.ts',
    );
    markup = await renderFixture();
    expect(markup).toContain('ngh="');
    expect(markup).toMatch(/<script[^>]+id="[^"]+-state"[^>]*>/);
  } finally {
    await server.close();
  }
  const root = resolve(__dirname, '../../..');
  const theme = await generateDocTheme();
  const { build } = await compile(`@import "tailwindcss";\n${theme}`, {
    base: resolve(root, 'apps/doc'),
    onDependency: () => {},
  });
  const classes = [false, true].flatMap((isChecked) =>
    Object.values(
      switchStyle({ isChecked } as Parameters<typeof switchStyle>[0]),
    ).flatMap((value) => value.split(/\s+/)),
  );
  // Flatten imports for setContent; this test does not verify published CSS resolution.
  css =
    build(classes) +
    [
      'motion-springs.generated.css',
      'motion-curves.generated.css',
      'motion.css',
    ]
      .map((file) =>
        readFileSync(
          resolve(root, 'packages/motion/public', file),
          'utf8',
        ).replace(/^@import.*;$/gm, ''),
      )
      .join('\n');
  const result = await viteBuild({
    configFile: false,
    root: resolve(__dirname, '../../..'),
    logLevel: 'error',
    define: {
      'process.env.NODE_ENV': JSON.stringify('development'),
      __MOTION_CHECKS__: 'true',
    },
    resolve: { conditions: ['browser', 'development'] },
    plugins: [angularTransform],
    oxc: { jsx: { runtime: 'automatic', development: true } },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve(
          __dirname,
          '../../ui-angular/tests/fixtures/switch-hydration-client.ts',
        ),
        formats: ['es'],
      },
      rollupOptions: { output: { codeSplitting: false } },
    },
  });
  const chunk = (Array.isArray(result) ? result[0] : result).output.find(
    (item) => item.type === 'chunk',
  );
  if (!chunk || chunk.type !== 'chunk')
    throw new Error('Hydration bundle missing');
  client = chunk.code.replace(/<\/script/gi, '<\\/script');
}, 60000);

for (const name of motionBrowsers(process.env.MOTION_BROWSERS)) {
  const engine = { chromium, firefox, webkit }[
    name as 'chromium' | 'firefox' | 'webkit'
  ];
  describe(`Angular Switch SSR hydration in ${name}`, () => {
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      it(`preserves the server node and resting offset with ${reducedMotion}`, async () => {
        const browser = await engine.launch();
        try {
          const page = await browser.newPage({ reducedMotion });
          const errors: string[] = [];
          page.on('pageerror', (error) => errors.push(error.message));
          page.on('console', (message) => {
            if (message.type() === 'error' || message.type() === 'warning')
              errors.push(message.text());
          });
          await page.setContent(`<style>${css}</style>${markup}<script>
            
            window.policyMediaListeners = new Set();
            window.policyObservers = new Set();
            const mediaAdd = MediaQueryList.prototype.addEventListener;
            const mediaRemove = MediaQueryList.prototype.removeEventListener;
            MediaQueryList.prototype.addEventListener = function(type, listener, options) {
              if (type === 'change' && this.media.replace(/\\s+/g, '') === '(prefers-reduced-motion:reduce)') window.policyMediaListeners.add(listener);
              return mediaAdd.call(this, type, listener, options);
            };
            MediaQueryList.prototype.removeEventListener = function(type, listener, options) {
              if (type === 'change') window.policyMediaListeners.delete(listener);
              return mediaRemove.call(this, type, listener, options);
            };
            const observe = MutationObserver.prototype.observe;
            const disconnect = MutationObserver.prototype.disconnect;
            MutationObserver.prototype.observe = function(target, options) {
              if (target === document.documentElement && options.attributeFilter?.includes('data-motion-policy')) window.policyObservers.add(this);
              return observe.call(this, target, options);
            };
            MutationObserver.prototype.disconnect = function() { window.policyObservers.delete(this); return disconnect.call(this); };
            window.startedAnimations = [];
            const animate = Element.prototype.animate;
            Element.prototype.animate = function(...args) {
              if (this === window.serverThumb || window.serverSwitch?.contains(this)) window.startedAnimations.push(args);
              return animate.apply(this, args);
            };
            window.serverSwitch = document.querySelector('[role=switch]');
            window.serverThumb = window.serverSwitch.firstElementChild;
            window.hydratedAt = null;
            window.motionSamples = new Promise(resolve => {
              const samples = [];
              let hydratedAt;
              const sample = () => {
                if (window.hydrated && hydratedAt === undefined) { hydratedAt = performance.now(); window.hydratedAt = hydratedAt; }
                samples.push([getComputedStyle(window.serverThumb).translate,
                  getComputedStyle(window.serverSwitch).visibility,
                  getComputedStyle(window.serverSwitch).display,
                  window.serverThumb.getAnimations().filter(animation => animation.playState === 'running').length, performance.now()]);
                if (hydratedAt !== undefined && performance.now() - hydratedAt >= 250) resolve(samples);
                else requestAnimationFrame(sample);
              };
              sample();
            });
            window.beforeHydration = { translate: window.serverThumb.style.translate, visibility: getComputedStyle(window.serverSwitch).visibility, display: getComputedStyle(window.serverSwitch).display };
            window.changes = [];
            new MutationObserver(records => records.forEach(record => window.changes.push([record.attributeName, window.serverThumb.style.translate, getComputedStyle(window.serverSwitch).visibility, getComputedStyle(window.serverSwitch).display, record.target === window.serverThumb && record.attributeName === 'style' ? record.oldValue : null]))).observe(window.serverSwitch, { attributes: true, attributeOldValue: true, subtree: true });
          </script><script type="module">${client}</script>`);
          await page
            .waitForFunction(
              () => (window as any).hydrated === true,
              undefined,
              { timeout: 5000 },
            )
            .catch(() => {
              throw new Error(`Client did not load: ${errors.join('; ')}`);
            });
          const control = page.getByRole('switch', { name: 'Hydrated switch' });
          await expect
            .poll(() =>
              control
                .locator(':scope > div')
                .first()
                .getAttribute('data-udx-switch-motion-reduce'),
            )
            .toBe(reducedMotion === 'reduce' ? '' : null);
          expect(
            await page.evaluate(() => ({
              sameSwitch:
                document.querySelector('[role=switch]') ===
                (window as any).serverSwitch,
              sameThumb:
                document.querySelector('[role=switch]')?.firstElementChild ===
                (window as any).serverThumb,
              before: (window as any).beforeHydration,
              changes: (window as any).changes,
            })),
          ).toMatchObject({
            sameSwitch: true,
            sameThumb: true,
            before: {
              translate: getSwitchHandleTranslate(20),
              visibility: 'visible',
              display: 'inline-flex',
            },
          });
          const changes = await page.evaluate(
            () =>
              (window as any).changes as [
                string,
                string,
                string,
                string,
                string | null,
              ][],
          );
          expect(
            changes.every(
              ([, translate, visibility, display]) =>
                translate === getSwitchHandleTranslate(20) &&
                visibility === 'visible' &&
                display !== 'none',
            ),
          ).toBe(true);
          // oldValue catches a temporary inline offset even if it was restored before a frame.
          for (const [, , , , oldStyle] of changes) {
            if (oldStyle !== null) {
              expect(
                await page.evaluate((style) => {
                  const element = document.createElement('div');
                  element.setAttribute('style', style);
                  return element.style.translate;
                }, oldStyle),
              ).toBe(getSwitchHandleTranslate(20));
            }
          }
          // Visibility and display are sampled per frame; synchronous transient changes
          // between frames are not observable through computed-style sampling.
          // Sampling starts before the client bundle and lasts beyond the 150 ms tween.
          const samples = await page.evaluate(
            () =>
              (window as any).motionSamples as Promise<
                [string, string, string, number, number][]
              >,
          );
          expect(samples.length).toBeGreaterThan(1);
          const hydratedAt = await page.evaluate(
            () => (window as any).hydratedAt as number,
          );
          expect(samples[0][4]).toBeLessThanOrEqual(hydratedAt);
          expect(
            samples[samples.length - 1][4] - hydratedAt,
          ).toBeGreaterThanOrEqual(250);
          expect(
            samples.every(
              ([translate, visibility, display, animations]) =>
                translate === '20px' &&
                visibility === 'visible' &&
                display !== 'none' &&
                animations === 0,
            ),
          ).toBe(true);
          expect(
            await page.evaluate(() => (window as any).startedAnimations.length),
          ).toBe(0);
          await control.focus();
          await page.keyboard.press('Space');
          await expect
            .poll(() => control.getAttribute('aria-checked'))
            .toBe('false');
          await expect
            .poll(() =>
              control
                .locator(':scope > div')
                .first()
                .evaluate((el) => (el as HTMLElement).style.translate),
            )
            .toBe(getSwitchHandleTranslate(0));
          expect(
            await page.evaluate(() => [
              (window as any).policyMediaListeners.size,
              (window as any).policyObservers.size,
            ]),
          ).toEqual([1, 1]);
          await page.evaluate(() => (window as any).dispose());
          expect(
            await page.evaluate(() => [
              (window as any).policyMediaListeners.size,
              (window as any).policyObservers.size,
            ]),
          ).toEqual([0, 0]);

          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 30000);
    }
  });
}

// @vitest-environment node
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { build as viteBuild } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { motionBrowsers } from './motion-browsers.mjs';

const root = resolve(__dirname, '../../..');
const fixtures = resolve(__dirname, '../../ui-svelte/tests/fixtures');

/** What the page reads at the next frame, after the client has hydrated the server markup and mounted a copy of it. */
interface Reading {
  readonly sameServerNode: boolean;
  readonly serverAnimations: number;
  readonly serverPhase: string | null;
  readonly serverStyle: string | null;
  readonly replayed: number;
  readonly later: number;
  readonly mounted: number;
  readonly connected: number;
}

let markup: string;
let client: string;
beforeAll(async () => {
  expect(typeof window).toBe('undefined');
  expect(typeof document).toBe('undefined');
  const serverResult = await viteBuild({
    configFile: false,
    root,
    logLevel: 'error',
    define: { __MOTION_CHECKS__: 'true' },
    plugins: [svelte({ configFile: false })],
    ssr: { noExternal: true },
    build: {
      ssr: resolve(fixtures, 'motion-hydration-server.ts'),
      write: false,
      minify: false,
      rollupOptions: { output: { codeSplitting: false } },
    },
  });
  const serverChunk = (
    Array.isArray(serverResult) ? serverResult[0] : serverResult
  ).output.find((item) => item.type === 'chunk');
  if (!serverChunk || serverChunk.type !== 'chunk')
    throw new Error('SSR bundle missing');
  const { renderFixture } = await import(
    `data:text/javascript;base64,${Buffer.from(serverChunk.code).toString('base64')}`
  );
  markup = renderFixture();

  const result = await viteBuild({
    configFile: false,
    root,
    logLevel: 'error',
    define: {
      'process.env.NODE_ENV': JSON.stringify('development'),
      __MOTION_CHECKS__: 'true',
    },
    resolve: { conditions: ['browser', 'development'] },
    plugins: [svelte({ configFile: false })],
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve(fixtures, 'motion-hydration-client.ts'),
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
  describe(`Svelte motion server content in ${name}`, () => {
    it('settles the server content, and plays the entry of what a script inserts', async () => {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage({ reducedMotion: 'no-preference' });
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error' || message.type() === 'warning')
            errors.push(message.text());
        });
        // The page takes the reading itself, at the first frame after the client: a reading asked for from here arrives after a round trip,
        // which can outlast a 200 ms entry on a slow machine.
        await page.addInitScript(() => {
          (window as any).readAtNextFrame = () => {
            (window as any).atNextFrame = new Promise<Reading>((resolve) =>
              requestAnimationFrame(() => {
                const server = document.querySelector<HTMLElement>(
                  '#root [data-testid="server"]',
                );
                const running = (element: Element | null) =>
                  element
                    ?.getAnimations()
                    .filter((animation) => animation.playState === 'running')
                    .length ?? 0;
                const at = (selector: string) =>
                  running(document.querySelector(selector));
                const reading = {
                  sameServerNode: server === (window as any).serverElement,
                  serverAnimations: server?.getAnimations().length ?? -1,
                  serverPhase:
                    server?.getAttribute('data-motion-phase') ?? null,
                  serverStyle: server?.getAttribute('style') ?? null,
                  replayed: at('#root [data-testid="replayed"]'),
                  later: at('#root [data-testid="later"]'),
                  mounted: at('#client [data-testid="server"]'),
                };
                (window as any).connectDetached();
                resolve({
                  ...reading,
                  connected: running((window as any).detachedServer),
                });
              }),
            );
          };
        });
        await page.goto('about:blank');
        await page.setContent(
          `<div id="root">${markup}</div><div id="client"></div><script>
            window.serverElement = document.querySelector('#root [data-testid="server"]');
          </script><script type="module">${client}</script><script type="module">readAtNextFrame()</script>`,
        );
        await page
          .waitForFunction(() => (window as any).hydrated === true, undefined, {
            timeout: 5000,
          })
          .catch(() => {
            throw new Error(`Client did not load: ${errors.join('; ')}`);
          });
        const atNextFrame: Reading = await page.evaluate(
          () => (window as any).atNextFrame,
        );
        expect(atNextFrame).toMatchObject({
          sameServerNode: true,
          serverAnimations: 0,
          serverPhase: 'rest',
          serverStyle: null,
        });
        // The element an `{#if}` shows after hydration, and the copy the client mounts, play their entries.
        expect(atNextFrame.later).toBeGreaterThan(0);
        expect(atNextFrame.mounted).toBeGreaterThan(0);
        // `enterOnAttach: true` on the replayed element asks for the entry anyway.
        expect(atNextFrame.replayed).toBeGreaterThan(0);
        // An element whose attachment ran while its subtree was detached was never painted: its entry plays, and shows once connected.
        expect(atNextFrame.connected).toBeGreaterThan(0);
        // The settled server element stays without an animation after its frames.
        expect(
          await page.evaluate(
            () =>
              new Promise<number>((resolve) =>
                setTimeout(
                  () =>
                    resolve(
                      document
                        .querySelector('#root [data-testid="server"]')
                        ?.getAnimations().length ?? -1,
                    ),
                  300,
                ),
              ),
          ),
        ).toBe(0);
        await page.evaluate(() => (window as any).dispose());
        expect(
          await page.evaluate(() => (window as any).serverElement.isConnected),
        ).toBe(false);
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    }, 30000);
  });
}

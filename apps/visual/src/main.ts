import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import './global.css';
import type { MountScene } from './scene';

/**
 * Shows one example of the documentation, alone: `/?framework=react&scene=button-variants`, with `dir=rtl` for a
 * right-to-left page. The page then carries `data-scene="ready"`, or `data-scene="failed"` with the error in the console.
 */
const frameworks: Record<string, () => Promise<{ mount: MountScene }>> = {
  react: () => import('./frameworks/react'),
  angular: () => import('./frameworks/angular'),
  svelte: () => import('./frameworks/svelte'),
};

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const framework = params.get('framework') ?? 'react';
const scene = params.get('scene') ?? '';

const loadFonts = () =>
  Promise.all(
    [400, 500, 700].map((weight) =>
      document.fonts.load(`${weight} 1em Roboto`),
    ),
  );

async function show() {
  root.dir = params.get('dir') ?? 'ltr';
  const load = frameworks[framework];
  if (!load) throw new Error(`No framework is named "${framework}"`);
  const container = document.createElement('main');
  // The place an example has in the documentation (Code.astro): centred in a flex container.
  container.className = 'flex min-h-32 items-center justify-center p-8';
  document.body.append(container);
  // Before the example: some components measure their text when they mount.
  const [{ mount }] = await Promise.all([load(), loadFonts()]);
  await mount(scene, container);
}

show().then(
  () => (root.dataset.scene = 'ready'),
  (error: unknown) => {
    root.dataset.scene = 'failed';
    throw error;
  },
);

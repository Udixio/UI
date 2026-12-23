import '@fontsource/noto-sans-arabic/400.css';
import '@fontsource/noto-sans-arabic/500.css';
import '@fontsource/noto-sans-arabic/700.css';
import '@fontsource/noto-sans-symbols-2/400.css';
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

/** Each font, with a character that only its own file has: a font loads the files of the text it is asked for. */
const fonts = [
  { family: 'Roboto', weights: [400, 500, 700], text: 'a' },
  { family: 'Noto Sans Arabic', weights: [400, 500, 700], text: 'ا' },
  { family: 'Noto Sans Symbols 2', weights: [400], text: '★' },
];

const loadFonts = () =>
  Promise.all(
    fonts.flatMap(({ family, weights, text }) =>
      weights.map((weight) =>
        document.fonts.load(`${weight} 1em "${family}"`, text),
      ),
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

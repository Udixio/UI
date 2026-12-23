import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { compile } from 'tailwindcss';
import { main } from '../main';

const tailwindDir = dirname(
  createRequire(import.meta.url).resolve('tailwindcss/index.css'),
);

/** The stylesheet of a project that loads the plugin, as a generated theme does. */
export const PLUGIN_STYLESHEET =
  '@import "tailwindcss";\n@plugin "@udixio/tailwind";';

/**
 * Compiles `source` with Tailwind and returns the CSS of `candidates`. The
 * plugin is `main` from the sources, not the built dist, so the specs see the
 * utilities and variants as they are written. Pass `'@import "tailwindcss";'`
 * for a project that does not load the plugin.
 */
export async function buildCss(
  candidates: string[],
  source: string = PLUGIN_STYLESHEET,
): Promise<string> {
  const compiled = await compile(source, {
    base: tailwindDir,
    loadStylesheet: async (id, base) => {
      const path =
        id === 'tailwindcss'
          ? join(tailwindDir, 'index.css')
          : id.startsWith('.')
            ? join(base, id)
            : join(tailwindDir, id.replace(/^tailwindcss\//, ''));
      return {
        path,
        base: dirname(path),
        content: readFileSync(path, 'utf8'),
      };
    },
    loadModule: async (id, base) => {
      if (id !== '@udixio/tailwind') throw new Error(`Unexpected plugin ${id}`);
      return { path: id, base, module: main };
    },
  });
  return compiled.build(candidates);
}

/**
 * Writes the markdown mirror of every motion page (motion-markdown-routes.ts) next to the HTML page it converts
 * (motion-markdown.ts). The mirror is read from the page that the reader gets, so the two cannot differ. The hook runs once
 * the pages are generated, before the adapter copies the output: the mirrors are deployed with the pages.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { motionPageMarkdown } from './motion-markdown.ts';
import { bareNote, motionMirrors } from './motion-markdown-routes.ts';

const MARKDOWN_EXTENSION = '.md';

export default function motionMarkdown(): AstroIntegration {
  let origin: string | undefined;
  return {
    name: 'udixio:motion-markdown',
    hooks: {
      'astro:config:done': ({ config }) => {
        if (config.site === undefined) {
          throw new Error('motion markdown: the site URL is not set');
        }
        origin = new URL(config.site).origin;
      },
      'astro:build:generated': async ({ dir, logger }) => {
        if (origin === undefined) {
          throw new Error('motion markdown: the site URL was not read');
        }
        const output = fileURLToPath(dir);
        const mirrors = motionMirrors();
        const planned = new Set(
          mirrors.map((mirror) =>
            mirror.target.slice(0, -MARKDOWN_EXTENSION.length),
          ),
        );
        // A link is written to a mirror that the build writes, planned here or already in the output (the other endpoints).
        const hasMirror = (path: string) =>
          planned.has(path) ||
          existsSync(join(output, `${path}${MARKDOWN_EXTENSION}`));

        for (const mirror of mirrors) {
          const html = readFileSync(
            join(output, mirror.source, 'index.html'),
            'utf8',
          );
          const body = await motionPageMarkdown(html, { origin, hasMirror });
          const note =
            mirror.bare === undefined
              ? ''
              : `${bareNote(mirror.bare, origin)}\n\n`;
          const file = join(output, mirror.target);
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, note + body);
        }
        logger.info(`${mirrors.length} motion pages written as markdown`);
      },
    },
  };
}

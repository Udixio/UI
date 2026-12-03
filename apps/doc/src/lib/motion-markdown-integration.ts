/**
 * Writes the markdown mirror of every motion page (motion-markdown-routes.ts) next to the HTML page it converts
 * (motion-markdown.ts). The mirror is read from the page that the reader gets, so the two cannot differ. The hook runs once
 * the pages are generated, before the adapter copies the output: the mirrors are deployed with the pages.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import {
  markdownPath,
  motionPageMarkdown,
  type MarkdownLinks,
} from './motion-markdown.ts';
import {
  bareNote,
  motionMirrors,
  siblingTabsNote,
  type MotionMirror,
} from './motion-markdown-routes.ts';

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
        const planned = new Set(mirrors.map((mirror) => mirror.page));
        // A link is written to a mirror that the build writes, planned here or already in the output (the other endpoints).
        const hasMirror = (path: string) =>
          planned.has(path) || existsSync(join(output, markdownPath(path)));
        const links: MarkdownLinks = { origin, hasMirror };

        for (const mirror of mirrors) {
          const file = join(output, markdownPath(mirror.page));
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, await markdownOf(mirror, output, links));
        }
        logger.info(`${mirrors.length} motion pages written as markdown`);
      },
    },
  };
}

/**
 * The markdown of a mirror: the note of a bare address, the converted page, and the line that names the other tabs of a
 * feature. Names the mirror in the error when its page was not built, or cannot be converted.
 */
async function markdownOf(
  mirror: MotionMirror,
  output: string,
  links: MarkdownLinks,
): Promise<string> {
  const route = markdownPath(mirror.page);
  let html: string;
  try {
    html = readFileSync(join(output, mirror.source, 'index.html'), 'utf8');
  } catch (cause) {
    throw new Error(
      `motion markdown: ${route} converts ${mirror.source}, which the build did not write`,
      { cause },
    );
  }
  let body: string;
  try {
    body = await motionPageMarkdown(html, links);
  } catch (cause) {
    throw new Error(`motion markdown: ${route} cannot be converted`, { cause });
  }
  const note =
    mirror.bare === undefined
      ? ''
      : `${bareNote(mirror.bare, links.origin)}\n\n`;
  const tabs =
    mirror.feature === undefined ? '' : siblingTabsNote(mirror.feature, links);
  return `${note}${body}${tabs === '' ? '' : `\n${tabs}\n`}`;
}

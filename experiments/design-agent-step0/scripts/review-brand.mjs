// What the review page shows of a brand: its theme config (verbatim), the brand kit's documents and the
// client brief, read from the files they live in so that the page cannot drift from them. The page
// renders it (review-page.mjs); this module only reads and parses.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { EXPERIMENT_ROOT } from './new-run.mjs';

// The kit variant the page shows: the one with the full brand kit.
export const KIT = 'v3';

const unquote = (text) => text.trim().replace(/^(['"])(.*)\1$/, '$2');

// The YAML front matter of DESIGN.md as a short outline: top-level keys, each with a value or with
// child entries (a "key: value" line or a "- item" line). It is no general YAML parser: the front
// matter of the kit is only ever this shape.
export function splitFrontMatter(markdown) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(markdown);
  if (!match) return { entries: [], body: markdown };
  const entries = [];
  for (const line of match[1].split('\n')) {
    const top = /^([\w-]+):\s*(.*)$/.exec(line);
    const child = /^\s+(?:([\w-]+):|-)\s*(.*)$/.exec(line);
    if (top)
      entries.push({ key: top[1], value: unquote(top[2]), children: [] });
    else if (child && entries.length > 0)
      entries
        .at(-1)
        .children.push({ key: child[1] ?? '', value: unquote(child[2]) });
  }
  return { entries, body: markdown.slice(match[0].length) };
}

async function markdownFiles(dir) {
  const names = await readdir(dir).catch(() => []);
  return names.filter((name) => name.endsWith('.md')).sort();
}

// DESIGN.md first, then design/*.md, then design/surfaces/*.md, each by name.
async function readKit(kitDir) {
  const { entries, body } = splitFrontMatter(
    await readFile(join(kitDir, 'DESIGN.md'), 'utf8'),
  );
  const documents = [{ path: 'DESIGN.md', markdown: body }];
  for (const folder of ['design', join('design', 'surfaces')]) {
    for (const name of await markdownFiles(join(kitDir, folder))) {
      documents.push({
        path: join(folder, name),
        markdown: await readFile(join(kitDir, folder, name), 'utf8'),
      });
    }
  }
  return { frontMatter: entries, documents };
}

export async function readBrand(brand, root = EXPERIMENT_ROOT) {
  const brandDir = join(root, 'brands', brand);
  const [themeConfig, kit, brief] = await Promise.all([
    readFile(join(brandDir, 'theme.config.ts'), 'utf8'),
    readKit(join(brandDir, 'kits', KIT)),
    readFile(join(root, 'briefs', `${brand}.md`), 'utf8'),
  ]);
  return { brand, themeConfig, kit, brief };
}

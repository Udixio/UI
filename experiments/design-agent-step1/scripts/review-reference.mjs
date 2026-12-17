// What the review page shows of a reference: the client's request, the shape plan when there is one, the
// theme config and the kit's files, read from the files they live in so that the page cannot drift from
// them. The page renders it (review-page.mjs); this module only reads and parses.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { splitFrontMatter } from '../../design-agent-step0/scripts/review-brand.mjs';
import { REFERENCE_KIT_DIR, REFERENCE_SHOTS_DIR, ROOT } from './experiment.mjs';

export const REQUEST_FILE = 'request.md';
export const PLAN_FILE = 'plan.md';
// The theme config is at the reference's root, beside request.md; the kit's files are under kit/.
export const THEME_FILE = 'theme.config.ts';
const DESIGN_FILE = 'DESIGN.md';

async function readOrNull(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// The files under dir, as paths relative to it, by name.
export async function filesUnder(dir) {
  try {
    const entries = await readdir(dir, {
      recursive: true,
      withFileTypes: true,
    });
    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

// The kit's files: DESIGN.md first (its front matter apart), then the other files by path. A markdown file is rendered as markdown, any other as code.
export async function readKit(kitDir) {
  const documents = [];
  let frontMatter = [];
  const names = await filesUnder(kitDir);
  names.sort((a, b) => Number(b === DESIGN_FILE) - Number(a === DESIGN_FILE));
  for (const name of names) {
    const text = await readFile(join(kitDir, name), 'utf8');
    if (name === DESIGN_FILE) {
      const split = splitFrontMatter(text);
      frontMatter = split.entries;
      documents.push({ path: name, kind: 'markdown', text: split.body });
    } else {
      documents.push({
        path: name,
        kind: name.endsWith('.md') ? 'markdown' : 'code',
        text,
      });
    }
  }
  return { frontMatter, documents };
}

// The request is required; the plan, the theme config and the kit are what the arm P produced, and
// are shown when they exist.
export async function readReference(reference, root = ROOT) {
  const referenceDir = join(root, 'references', reference);
  const request = await readOrNull(join(referenceDir, REQUEST_FILE));
  if (request === null)
    throw new Error(
      `no ${REQUEST_FILE} for reference "${reference}" in ${referenceDir}`,
    );
  const kitDir = join(referenceDir, REFERENCE_KIT_DIR);
  return {
    reference,
    request,
    plan: await readOrNull(join(referenceDir, PLAN_FILE)),
    themeConfig: await readOrNull(join(referenceDir, THEME_FILE)),
    kit: await readKit(kitDir),
  };
}

// Which of the PNG files of a folder is the desktop capture and which the mobile one: the file whose
// name holds "mobile" is the mobile one; the desktop one is the file named after "desktop", else the
// first of the others. Names are looked at in order, case aside; null for a capture that is not there.
export function pickCaptures(names) {
  const pngs = names.filter((name) => /\.png$/i.test(name)).sort();
  const mobile = pngs.find((name) => /mobile/i.test(name)) ?? null;
  const others = pngs.filter((name) => name !== mobile);
  const desktop =
    others.find((name) => /desktop/i.test(name)) ?? others[0] ?? null;
  return { desktop, mobile };
}

// The real captures of a set: by section key, the path of each row's capture relative to root, or null
// when the folder (references/<ref>/shots/<page>/) has none yet. Whatever the PNGs are called, see pickCaptures.
export async function discoverCaptures(set, root = ROOT) {
  const found = {};
  for (const reference of set.references) {
    for (const page of set.pages) {
      const relative = join('references', reference, REFERENCE_SHOTS_DIR, page);
      const names = await readdir(join(root, relative)).catch((error) => {
        if (error.code === 'ENOENT') return [];
        throw error;
      });
      const picked = pickCaptures(names);
      found[`${reference}/${page}`] = Object.fromEntries(
        Object.entries(picked).map(([row, name]) => [
          row,
          name === null ? null : join(relative, name),
        ]),
      );
    }
  }
  return found;
}

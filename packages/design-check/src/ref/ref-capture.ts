// A run of ref: the captures of a page on the open web, written into <project>/.udixio/refs/<name>/, beside the project's own
// captures. The run is written into a staging folder beside that one, and put in its place once it is whole: a run that
// fails leaves the folder of the earlier run as it was. capture.json lists the files and records the url, the date and the
// banner: "left" when some width left a banner in view, else "refused" when some width refused one, else "none" when no
// width saw a banner (combineBanners). The staging
// folders of a name are named with a dot on each side of the name, which no name contains (a name is a slug): a run sweeps the
// stale ones of its own name, and none of another name's. Two runs of one name at once are not supported.
import { randomUUID } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import { requireBrowser, withBrowser } from '../browser';
import { createFinding, type Finding } from '../finding';
import { isMissingFile } from '../missing-file';
import { DEFAULT_WIDTH, MOBILE_WIDTH } from '../page-session';
import { REFS_DIR } from '../paths';
import { captureFilms } from './ref-films';
import { captureWidth } from './ref-width';
import { type BannerOutcome, combineBanners } from './refusal';

/** The file that records what a run captured. */
export const CAPTURE_FILE = 'capture.json';

/** A width the stills are taken at, and the blocks after the header that get a PNG there (Infinity: all of them). */
export interface Still {
  readonly width: number;
  readonly blocks: number;
}

/** The stills of a run: all the blocks at the default width, the first two after the header at the mobile width, as the lab's reference captures did. */
export const STILLS: readonly Still[] = [
  { width: DEFAULT_WIDTH, blocks: Number.POSITIVE_INFINITY },
  { width: MOBILE_WIDTH, blocks: 2 },
];

/** What a run is asked for: the page, the name of its folder, and the project it is written in. */
export interface ReferenceRequest {
  readonly url: string;
  readonly name: string;
  readonly projectDir: string;
}

/** What a run came to: the absolute paths of the files written, in order, and its INFO findings. */
export interface ReferenceResult {
  readonly paths: string[];
  readonly findings: Finding[];
}

// The INFO finding of the widths whose banner was left in view: the captures there may show it.
function bannerFinding(widths: readonly number[]): Finding {
  return createFinding(
    'INFO',
    'cookie-banner',
    'page',
    'no control refuses the non-essential cookies at ' +
      widths.map((width) => width + 'px').join(', ') +
      ': the captures there may show a cookie banner',
  );
}

/**
 * Captures the page into <project>/.udixio/refs/<name>/. Throws when no browser is found (before anything is written), when
 * the page cannot be loaded, or when it answers with an error status.
 */
export async function captureReference({
  url,
  name,
  projectDir,
}: ReferenceRequest): Promise<ReferenceResult> {
  // The browser is found before anything is written: a missing one is named at once.
  const choice = await requireBrowser();
  const refsDir = join(projectDir, REFS_DIR);
  const folder = join(refsDir, name);
  await mkdir(refsDir, { recursive: true });
  await sweepStaging(refsDir, name);
  const staging = await mkdtemp(join(refsDir, stagingPrefix(name)));
  try {
    const date = new Date().toISOString();
    const files: string[] = [];
    const findings: Finding[] = [];
    const leftAt: number[] = [];
    const banners: BannerOutcome[] = [];
    await withBrowser(choice, async (browser) => {
      for (const { width, blocks } of STILLS) {
        const captured = await captureWidth(browser, {
          url,
          outDir: staging,
          width,
          blocks,
        });
        files.push(...captured.files);
        findings.push(...captured.findings);
        banners.push(captured.banner);
        if (captured.banner === 'left') leftAt.push(width);
      }
      const films = await captureFilms(browser, { url, outDir: staging });
      files.push(...films.files);
      findings.push(...films.findings);
    });
    if (leftAt.length > 0) findings.push(bannerFinding(leftAt));
    const banner = combineBanners(banners);
    await writeFile(
      join(staging, CAPTURE_FILE),
      JSON.stringify({ url, date, banner, files }, null, 2) + '\n',
    );
    files.push(CAPTURE_FILE);
    await replaceFolder(
      staging,
      folder,
      join(refsDir, stagingPrefix(name) + randomUUID()),
    );
    return { paths: files.map((file) => join(folder, file)), findings };
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
}

// The prefix of the staging folders of a name: a dot, the name, and a dot.
function stagingPrefix(name: string): string {
  return '.' + name + '.';
}

// Removes the staging folders that earlier runs of the name left behind: a run that stopped before its folder was put in place.
async function sweepStaging(refsDir: string, name: string): Promise<void> {
  const prefix = stagingPrefix(name);
  for (const entry of await readdir(refsDir)) {
    if (entry.startsWith(prefix))
      await rm(join(refsDir, entry), { recursive: true, force: true });
  }
}

// Puts the staging folder in place of the folder of the name, so that the folder is never half written: the earlier folder is
// moved aside first, the staging folder is renamed into its place, and the earlier one is removed. When the staging folder
// cannot be put in place, the earlier folder is moved back. A run that stops between the two renames leaves its earlier folder
// beside the folder, where the next run sweeps it.
async function replaceFolder(
  staging: string,
  folder: string,
  aside: string,
): Promise<void> {
  const movedAside = await moveAside(folder, aside);
  try {
    await rename(staging, folder);
  } catch (error) {
    if (movedAside) await rename(aside, folder);
    throw error;
  }
  if (movedAside) await rm(aside, { recursive: true, force: true });
}

// Whether the folder was moved aside: the first run of a name has no folder to move.
async function moveAside(folder: string, aside: string): Promise<boolean> {
  try {
    await rename(folder, aside);
    return true;
  } catch (error) {
    if (isMissingFile(error)) return false;
    throw error;
  }
}

// beside: the project's own page put beside a reference that ref captured, in one PNG per comparison. Without a section, the
// first screen at 1440 pixels, and the full pages at 1440 (at half scale, so that the pair is about 1440 wide) and at 390,
// each beside the reference's. A full page the reference lacks (ref skipped it) gets no picture, and an INFO finding says so.
// With a section and a block (BlockPair), the project's section beside the reference's block. The pictures are all composed
// first, then written into <project>/.udixio/beside/<name>/ through a staging folder beside it, moved in one rename each: a run
// that fails leaves the pictures of the earlier runs as they were, and the pictures of other sections stay. A page with no
// visible text, or one that throws, is a FAIL finding (its checks are in beside-capture.ts), and its pictures are written all
// the same. A picture the stitcher cut to fit is an INFO finding.
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser } from 'playwright-core';
import { requireBrowser, withBrowser } from '../browser';
import { MAX_BOARD_HEIGHT } from '../filmstrip-stitch';
import { createFinding, type Finding } from '../finding';
import { labelPlace } from '../finding-label';
import { DEFAULT_WIDTH, MOBILE_WIDTH, viewportFor } from '../page-session';
import { BESIDE_DIR } from '../paths';
import {
  blockFileName,
  firstScreenFileName,
  pageFileName,
} from '../ref/ref-width';
import { withServedProject } from '../serve';
import { loadTarget, type Target, type TargetArgs } from '../target';
import { captureScreens, captureSection } from './beside-capture';
import {
  composeBeside,
  type BesideSide,
  type ComposedPicture,
} from './beside-compose';
import { BESIDE_FIRST_SCREEN, sectionFileName } from './beside-files';
import {
  missingBlockError,
  optionalReferenceFile,
  readReferenceFile,
  referenceBlocks,
  referenceNamed,
  type Reference,
} from './beside-references';

/** The INFO finding kind of a picture the stitcher cut to fit its height. */
export const BESIDE_CAPPED_KIND = 'beside-capped';
/** The INFO finding kind of a full page the reference has no picture of: ref skipped it, so no picture of it is written. */
export const BESIDE_SKIPPED_KIND = 'beside-skipped';
// The scale of the full pages at the desktop width: half, so that the two pages together are about as wide as the desktop.
const DESKTOP_PAGE_SCALE = 0.5;
// The scale of every other comparison: the pictures at their own size.
const OWN_SIZE = 1;
const PROJECT_LABEL = 'yours';

/** A section of the project beside a block of the reference, both read at a width. */
export interface BlockPair {
  readonly section: number;
  readonly block: number;
  readonly width: number;
}

/** What beside is asked for: the project, the reference's name, and the pair of a section and a block, or none. */
export interface BesideRequest {
  readonly target: TargetArgs;
  readonly name: string;
  readonly pair: BlockPair | null;
}

/** What beside resolves: the absolute paths of the PNGs written, in order, and its findings. */
export interface BesideResult {
  readonly paths: string[];
  readonly findings: Finding[];
}

// A picture as it is named in the folder of its reference, with what it was composed of.
interface NamedPicture {
  readonly name: string;
  readonly composed: ComposedPicture;
}

// The pictures of a request, with the findings of the run that made them, before they are written.
interface Pictures {
  readonly pictures: NamedPicture[];
  readonly findings: Finding[];
}

const side = (label: string, png: Buffer): BesideSide => ({ label, png });

// The label of the reference's side: its name, as the folder names it.
const referenceLabel = (reference: Reference): string =>
  'reference: ' + reference.name;

// The label of a width in a finding's place, as look and probe label the findings they read at a width.
const widthLabel = (width: number): string => '[' + width + 'px]';

// The findings of a capture at a width, each labelled with the width: a page that fails at two widths gives two findings.
const labelled = (findings: readonly Finding[], width: number): Finding[] =>
  findings.map((finding) => labelPlace(finding, widthLabel(width)));

// The INFO finding of a full page the reference has no picture of: ref skipped it, so the comparison is not written.
function skippedFinding(reference: Reference, file: string): Finding {
  return createFinding(
    'INFO',
    BESIDE_SKIPPED_KIND,
    file,
    'the reference "' +
      reference.name +
      '" has no ' +
      file +
      ' (ref skipped it), so the picture is not written',
  );
}

// The first screen at the desktop width, and the full pages at both widths, each beside the reference's. The reference's first
// screen is required: a reference without one fails (readReferenceFile). A full page it lacks is skipped, with an INFO.
async function screenPictures(
  reference: Reference,
  target: Target,
): Promise<Pictures> {
  const desktop = DEFAULT_WIDTH;
  const phone = MOBILE_WIDTH;
  const firstScreen = await readReferenceFile(
    reference,
    firstScreenFileName(viewportFor(desktop)),
  );
  const desktopPage = await optionalReferenceFile(
    reference,
    pageFileName(desktop),
  );
  const phonePage = await optionalReferenceFile(reference, pageFileName(phone));
  const findings: Finding[] = [];
  if (desktopPage === null)
    findings.push(skippedFinding(reference, pageFileName(desktop)));
  if (phonePage === null)
    findings.push(skippedFinding(reference, pageFileName(phone)));
  const choice = await requireBrowser();
  return withServedProject(target, (served) =>
    withBrowser(choice, async (browser) => {
      const url = served.origin + target.path;
      const theirs = referenceLabel(reference);
      const onDesktop = await captureScreens(browser, url, desktop);
      findings.push(...labelled(onDesktop.findings, desktop));
      const pictures: NamedPicture[] = [
        {
          name: BESIDE_FIRST_SCREEN,
          composed: await composeBeside(
            browser,
            side(PROJECT_LABEL, onDesktop.value.firstScreen),
            side(theirs, firstScreen),
            OWN_SIZE,
          ),
        },
      ];
      if (desktopPage !== null)
        pictures.push({
          name: pageFileName(desktop),
          composed: await composeBeside(
            browser,
            side(PROJECT_LABEL, onDesktop.value.fullPage),
            side(theirs, desktopPage),
            DESKTOP_PAGE_SCALE,
          ),
        });
      if (phonePage !== null) {
        const onPhone = await captureScreens(browser, url, phone);
        findings.push(...labelled(onPhone.findings, phone));
        pictures.push({
          name: pageFileName(phone),
          composed: await composeBeside(
            browser,
            side(PROJECT_LABEL, onPhone.value.fullPage),
            side(theirs, phonePage),
            OWN_SIZE,
          ),
        });
      }
      return { pictures, findings };
    }),
  );
}

// One section of the project beside one block of the reference, both at the pair's width.
async function blockPictures(
  reference: Reference,
  target: Target,
  pair: BlockPair,
): Promise<Pictures> {
  const blocks = await referenceBlocks(reference, pair.width);
  if (!blocks.some((block) => block.index === pair.block))
    throw missingBlockError(reference, pair.block, pair.width, blocks);
  const theirsPng = await readReferenceFile(
    reference,
    blockFileName(pair.block, pair.width),
  );
  const choice = await requireBrowser();
  return withServedProject(target, (served) =>
    withBrowser(choice, async (browser: Browser) => {
      const section = await captureSection(
        browser,
        served.origin + target.path,
        pair.width,
        pair.section,
      );
      const composed = await composeBeside(
        browser,
        side(PROJECT_LABEL + ', section ' + pair.section, section.value),
        side(referenceLabel(reference) + ', block ' + pair.block, theirsPng),
        OWN_SIZE,
      );
      return {
        pictures: [
          {
            name: sectionFileName(pair.section, pair.block, pair.width),
            composed,
          },
        ],
        findings: [...section.findings],
      };
    }),
  );
}

// The INFO finding of a picture the stitcher cut: it names the file and the height the stitcher takes at most.
function cutFinding(name: string): Finding {
  return createFinding(
    'INFO',
    BESIDE_CAPPED_KIND,
    name,
    'cut at ' +
      MAX_BOARD_HEIGHT +
      ' px, the most the stitcher makes: the two pictures are cut at the same height',
  );
}

// Writes the pictures of a reference into its folder in besideDir, through a staging folder beside that folder: each file is
// written into the staging folder first, then moved into the folder, over the file of its name. Each move is one rename, which
// is atomic on the one filesystem the two folders share. The pictures of this run are the only ones it touches: the others
// of the folder stay. The staging folder is removed whatever happens. Resolves the paths written, in order.
async function writePictures(
  besideDir: string,
  name: string,
  pictures: readonly NamedPicture[],
): Promise<string[]> {
  const outDir = join(besideDir, name);
  await mkdir(besideDir, { recursive: true });
  const staging = await mkdtemp(join(besideDir, '.' + name + '.'));
  try {
    for (const { name: file, composed } of pictures)
      await writeFile(join(staging, file), composed.png);
    await mkdir(outDir, { recursive: true });
    const paths: string[] = [];
    for (const { name: file } of pictures) {
      await rename(join(staging, file), join(outDir, file));
      paths.push(join(outDir, file));
    }
    return paths;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

/**
 * Puts the project's page beside the reference the request names, and writes the pictures. Throws a UsageError for a
 * reference the project does not have, or for a block it has no picture of; throws an Error when the reference lacks its
 * first screen, or when the browser, the server or the page cannot give what is asked for. A page with no visible text, or
 * one that throws, is a FAIL finding: its pictures are written all the same.
 */
export async function beside({
  target,
  name,
  pair,
}: BesideRequest): Promise<BesideResult> {
  const reference = await referenceNamed(target.projectDir, name);
  const loaded = await loadTarget(target);
  const { pictures, findings } =
    pair === null
      ? await screenPictures(reference, loaded)
      : await blockPictures(reference, loaded, pair);
  const paths = await writePictures(
    join(target.projectDir, BESIDE_DIR),
    name,
    pictures,
  );
  const cut = pictures
    .filter(({ composed }) => composed.capped)
    .map(({ name: file }) => cutFinding(file));
  return { paths, findings: [...findings, ...cut] };
}

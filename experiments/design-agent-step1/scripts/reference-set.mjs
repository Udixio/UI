// The reference set of a page: the captures of every width, and the films of the widths asked for, with
// capture.json listing what was written.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import { captureFilms } from './reference-film.mjs';
import { assertWebUrl } from './reference-page.mjs';
import { captureWidth } from './reference-width.mjs';

// Captures url into outDir for set: { widths, blocks, film, locale } as parseReferenceArgs gives it. Resolves the
// manifest it writes to outDir/capture.json: url, date, locale, userAgent, files, and dismissed (per width,
// whether a cookie banner was dismissed).
export async function captureReferenceSet(
  url,
  outDir,
  { widths, blocks, film, locale },
) {
  assertWebUrl(url);
  await mkdir(outDir, { recursive: true });
  const files = [];
  const dismissed = {};
  let userAgent = null;
  const browser = await chromium.launch();
  try {
    for (const width of widths) {
      const result = await captureWidth(browser, url, outDir, width, {
        blocks,
        locale,
      });
      files.push(...result.files);
      dismissed[width] = result.dismissed;
      userAgent ??= result.userAgent;
    }
    for (const width of film ?? [])
      files.push(
        ...(await captureFilms(browser, url, outDir, width, { locale })),
      );
  } finally {
    await browser.close();
  }
  const manifest = {
    url,
    date: new Date().toISOString(),
    locale,
    userAgent,
    files,
    dismissed,
  };
  await writeFile(
    join(outDir, 'capture.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return manifest;
}

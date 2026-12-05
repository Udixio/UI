// The "see" lines a command prints after its findings: the docs page that explains each kind of finding, once per page,
// with the base of the documentation resolved as the docs command resolves it (docs.ts).
import { docsBase, docsPageUrl } from './docs';
import type { Finding } from './finding';
import { FINDING_DOCS } from './finding-docs-table';
import type { CommandIo } from './io';

/** The paths of the docs pages of the kinds the findings have, once each, in the order the kinds first appear. */
export function findingDocsPages(
  findings: readonly Pick<Finding, 'kind'>[],
): string[] {
  const pages = new Set<string>();
  for (const { kind } of findings) {
    const page = Object.hasOwn(FINDING_DOCS, kind)
      ? FINDING_DOCS[kind]
      : undefined;
    if (page !== undefined) pages.add(page);
  }
  return [...pages];
}

/**
 * Prints one "see <base>/<path>.md" line per docs page of the findings, through io, after them. The base is the one of
 * docs (UDIXIO_DOCS_URL, else docsUrl of the project's design.json, else the public site). Nothing is read when no
 * finding has a page.
 */
export async function printFindingDocs(
  io: Pick<CommandIo, 'stdout'>,
  findings: readonly Pick<Finding, 'kind'>[],
  projectDir: string,
  env?: Readonly<Record<string, string | undefined>>,
): Promise<void> {
  const pages = findingDocsPages(findings);
  if (pages.length === 0) return;
  const base = await docsBase(projectDir, env);
  for (const page of pages) io.stdout('see ' + docsPageUrl(base, page));
}

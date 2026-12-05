// What is wired and what is missing, for a project: udixio-design doctor [--project <dir>] [--url <origin>] [--json]
// One finding per line: INFO a thing that is in place, WARN a thing that is missing and what that costs, FAIL a thing
// the checks cannot go without. Exit 0 unless a FAIL: a missing browser or server is a WARN here, since doctor is the
// command that says so (the commands that need them exit 3).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BOOLEAN, parseFlags, STRING, type FlagSet } from './args';
import { BROWSER_ENV, INSTALL_COMMAND, findBrowser } from './browser';
import { DESIGN_CONFIG_PATH, readDesignConfig } from './design-config';
import type { Command } from './dispatch';
import { docsBase, DOCS_URL_ENV } from './docs';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import { createFinding, formatFinding, type Finding } from './finding';
import { consoleIo, type CommandIo } from './io';
import {
  detectProject,
  type PackageManifest,
  type ProjectKind,
} from './project-kind';
import { planServing } from './serve';
import { projectDirOf } from './target';

export const USAGE =
  'usage: udixio-design doctor [--project <dir>] [--url <origin>] [--json]';
/** The oldest Node this package supports, as [major, minor]: the engines of its package.json. */
export const MIN_NODE: readonly [number, number] = [22, 13];
// The page of the docs site that answers when the site is up.
const DOCS_PROBE_PATH = '/llms.txt';
const DOCS_TIMEOUT_MS = 5000;

const FLAGS: FlagSet = {
  '--project': STRING,
  '--url': STRING,
  '--json': BOOLEAN,
};

/** Whether a Node version ("22.13.1") is at least [major, minor]. */
export function nodeIsSupported(
  version: string,
  [major, minor]: readonly [number, number] = MIN_NODE,
): boolean {
  const [nodeMajor, nodeMinor] = version.split('.').map(Number);
  return nodeMajor > major || (nodeMajor === major && nodeMinor >= minor);
}

/** The findings about what a project depends on, from its manifest. */
export function projectFindings(kind: ProjectKind): Finding[] {
  const findings: Finding[] = [];
  const stack = [
    kind.framework,
    kind.vite ? 'vite' : null,
    kind.tailwind ? 'tailwind' : null,
  ].filter(Boolean);
  findings.push(
    kind.framework === 'unknown'
      ? createFinding(
          'WARN',
          'doctor-project',
          'project',
          'no React, Angular, Svelte or Vue dependency: the browser tools still read any page they are given a URL for',
        )
      : createFinding('INFO', 'doctor-project', 'project', stack.join(', ')),
  );
  findings.push(
    kind.theme
      ? createFinding('INFO', 'doctor-theme', '@udixio/theme', 'a dependency')
      : createFinding(
          'WARN',
          'doctor-theme',
          '@udixio/theme',
          'not a dependency: the theme check and the design tokens need it',
        ),
  );
  findings.push(
    kind.motion
      ? createFinding('INFO', 'doctor-motion', '@udixio/motion', 'a dependency')
      : createFinding(
          'WARN',
          'doctor-motion',
          '@udixio/motion',
          'not a dependency: animation has no Udixio tokens to use',
        ),
  );
  findings.push(
    createFinding(
      'INFO',
      'doctor-components',
      '@udixio/ui-*',
      kind.uiAdapters.length > 0
        ? kind.uiAdapters.join(', ')
        : 'none installed (the components are optional)',
    ),
  );
  if (kind.otherUi.length > 0)
    findings.push(
      createFinding(
        'INFO',
        'doctor-other-ui',
        'project',
        'also uses ' + kind.otherUi.join(', '),
      ),
    );
  if (kind.otherAnimation.length > 0)
    findings.push(
      createFinding(
        'INFO',
        'doctor-other-animation',
        'project',
        'also uses ' + kind.otherAnimation.join(', '),
      ),
    );
  return findings;
}

/** Whether the documentation site answers. */
async function docsReachable(base: string): Promise<string | null> {
  try {
    const response = await fetch(base + DOCS_PROBE_PATH, {
      signal: AbortSignal.timeout(DOCS_TIMEOUT_MS),
    });
    return response.ok ? null : 'answers with status ' + response.status;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

async function readManifest(
  projectDir: string,
): Promise<PackageManifest | null> {
  try {
    return JSON.parse(
      await readFile(join(projectDir, 'package.json'), 'utf8'),
    ) as PackageManifest;
  } catch {
    return null;
  }
}

/** Everything doctor reports on a project. */
export async function diagnose(
  projectDir: string,
  url: string | null,
): Promise<Finding[]> {
  const findings: Finding[] = [];
  findings.push(
    nodeIsSupported(process.versions.node)
      ? createFinding('INFO', 'doctor-node', 'node', process.versions.node)
      : createFinding(
          'FAIL',
          'doctor-node',
          'node',
          process.versions.node + ' is older than ' + MIN_NODE.join('.'),
        ),
  );
  const browser = await findBrowser();
  findings.push(
    browser === null
      ? createFinding(
          'WARN',
          'doctor-browser',
          'browser',
          'none found: probe, shot, look and copy cannot run. Install Chrome or Chromium, set ' +
            BROWSER_ENV +
            ', or ask the user before running ' +
            INSTALL_COMMAND,
        )
      : createFinding(
          'INFO',
          'doctor-browser',
          'browser',
          browser.executablePath ?? "Playwright's Chromium",
        ),
  );
  const manifest = await readManifest(projectDir);
  if (manifest === null)
    findings.push(
      createFinding(
        'WARN',
        'doctor-project',
        'project',
        'no package.json in ' + projectDir,
      ),
    );
  else findings.push(...projectFindings(detectProject(manifest)));
  const config = await readDesignConfig(projectDir);
  const plan = await planServing({ projectDir, url, config });
  findings.push(
    plan.kind === 'none'
      ? createFinding('WARN', 'doctor-serve', 'serve', plan.reason)
      : createFinding(
          'INFO',
          'doctor-serve',
          'serve',
          plan.kind === 'running'
            ? plan.origin + ' (' + plan.source + ')'
            : plan.kind === 'command'
              ? 'starts "' + plan.command + '" (' + DESIGN_CONFIG_PATH + ')'
              : "starts the project's vite dev server",
        ),
  );
  const base = await docsBase(projectDir);
  const unreachable = await docsReachable(base);
  findings.push(
    unreachable === null
      ? createFinding('INFO', 'doctor-docs', 'docs', base)
      : createFinding(
          'WARN',
          'doctor-docs',
          'docs',
          base +
            ' ' +
            unreachable +
            ': docs pages cannot be read (set ' +
            DOCS_URL_ENV +
            ' or "docsUrl")',
        ),
  );
  return findings;
}

/** Runs the diagnosis the command line asks for, prints it through io and resolves the exit code. */
export async function runDoctor(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, FLAGS, USAGE);
  const projectDir = projectDirOf(args);
  const findings = await diagnose(projectDir, args.string('--url'));
  if (args.has('--json'))
    io.stdout(JSON.stringify({ projectDir, findings }, null, 2));
  else {
    io.stdout('doctor ' + projectDir);
    for (const finding of findings) io.stdout(formatFinding(finding));
  }
  return findings.some((finding) => finding.level === 'FAIL')
    ? EXIT_FINDINGS
    : EXIT_OK;
}

export const doctorCommand: Command = {
  summary:
    'what is wired and what is missing: node, browser, project, server, docs',
  run: (args) => runDoctor(args),
};

// What is wired and what is missing, for a project: udixio-design doctor [--project <dir>] [--url <origin>] [--write] [--json]
// One finding per line: INFO a thing that is in place, WARN a thing that is missing and what that costs, FAIL a thing
// the checks cannot go without, or a file that cannot be read. Exit 0 unless a FAIL: a missing browser or server is a WARN
// here, since doctor is the command that says so (the commands that need them exit 3). --write records the page to
// check, and the --url given, in .udixio/design.json when there is no such file yet.
import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { BOOLEAN, parseFlags, STRING, UsageError, type FlagSet } from './args';
import { applyAccepted } from './accept';
import { BROWSER_ENV, INSTALL_COMMAND, findBrowser } from './browser';
import {
  DESIGN_CONFIG_PATH,
  readDesignConfig,
  type AcceptEntry,
  type DesignConfig,
} from './design-config';
import { readManifest } from './manifest';
import type { Command } from './dispatch';
import { docsBase, DOCS_URL_ENV } from './docs';
import { MIN_NODE } from './engines';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import { createFinding, type Finding } from './finding';
import { printFindings } from './finding-docs';
import { consoleIo, type CommandIo } from './io';
import { detectProject, type ProjectKind } from './project-kind';
import { planServing, type ServingPlan } from './serve';
import { projectDirOf } from './target';

export const USAGE =
  'usage: udixio-design doctor [--project <dir>] [--url <origin>] [--write] [--json]';
// The page of the docs site that answers when the site is up.
const DOCS_PROBE_PATH = '/llms.txt';
const DOCS_TIMEOUT_MS = 5000;
// The pages a design.json records when doctor writes it: the home page, which check reads when none is given.
const DEFAULT_PATHS = ['/'];

const FLAGS: FlagSet = {
  '--project': STRING,
  '--url': STRING,
  '--write': BOOLEAN,
  '--json': BOOLEAN,
};

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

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

/** The browser: found (INFO), missing (WARN: the commands that need one say so), or named by the variable but unusable (FAIL). */
async function browserFinding(): Promise<Finding> {
  try {
    const browser = await findBrowser();
    return browser === null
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
        );
  } catch (error) {
    return createFinding('FAIL', 'doctor-browser', 'browser', reasonOf(error));
  }
}

/** The project's design.json, or why it cannot be read. */
type ConfigReading =
  { readonly config: DesignConfig } | { readonly error: string };

async function readConfigReading(projectDir: string): Promise<ConfigReading> {
  try {
    return { config: await readDesignConfig(projectDir) };
  } catch (error) {
    return { error: reasonOf(error) };
  }
}

/** How the page would be served. Without a --url, a design.json that cannot be read leaves nothing to plan. */
async function servingFinding(
  projectDir: string,
  url: string | null,
  reading: ConfigReading,
): Promise<Finding> {
  if ('error' in reading && url === null)
    return createFinding(
      'WARN',
      'doctor-serve',
      'serve',
      'cannot be planned until ' + DESIGN_CONFIG_PATH + ' can be read',
    );
  const plan: ServingPlan = await planServing({
    projectDir,
    url,
    config: 'config' in reading ? reading.config : {},
  });
  if (plan.kind === 'none')
    return createFinding('WARN', 'doctor-serve', 'serve', plan.reason);
  return createFinding(
    'INFO',
    'doctor-serve',
    'serve',
    plan.kind === 'running'
      ? plan.origin + ' (' + plan.source + ')'
      : plan.kind === 'command'
        ? 'starts "' + plan.command + '" (' + DESIGN_CONFIG_PATH + ')'
        : "starts the project's vite dev server",
  );
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** The accept list of the project's design.json: none when the file cannot be read, which doctor reports as a FAIL. */
async function acceptOf(projectDir: string): Promise<readonly AcceptEntry[]> {
  const reading = await readConfigReading(projectDir);
  return 'config' in reading ? (reading.config.accept ?? []) : [];
}

/**
 * Records .udixio/design.json with the pages to check and the --url given, when the project has no such file. A file
 * that is there is left as it is: it is the user's.
 */
export async function writeDesignConfig(
  projectDir: string,
  url: string | null,
): Promise<Finding> {
  const path = join(projectDir, DESIGN_CONFIG_PATH);
  if (await exists(path))
    return createFinding(
      'INFO',
      'doctor-config',
      DESIGN_CONFIG_PATH,
      'already there: left as it is',
    );
  const record = { ...(url === null ? {} : { url }), paths: DEFAULT_PATHS };
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(record, null, 2) + '\n');
  return createFinding(
    'INFO',
    'doctor-config',
    DESIGN_CONFIG_PATH,
    'written: ' + JSON.stringify(record),
  );
}

/**
 * A path quoted for the shell of the platform: single quotes on POSIX, where a single quote in the path is written as
 * '\''; double quotes on Windows.
 */
export function shellQuote(
  path: string,
  platform: NodeJS.Platform = process.platform,
): string {
  if (platform === 'win32') return '"' + path + '"';
  return "'" + path.replace(/'/g, "'\\''") + "'";
}

/**
 * The fastest way to call this installed CLI again: the node call of the running cli.js (argv[1], resolved to an
 * absolute path). Node starts in a fraction of a second where a package manager's exec takes several seconds per call.
 */
export function runAsFinding(
  cliPath: string = process.argv[1] ?? '',
  cwd: string = process.cwd(),
  platform: NodeJS.Platform = process.platform,
): Finding {
  return createFinding(
    'INFO',
    'doctor-run',
    'run as',
    'node ' + shellQuote(resolve(cwd, cliPath), platform),
  );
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
  findings.push(runAsFinding());
  findings.push(await browserFinding());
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
  const reading = await readConfigReading(projectDir);
  if ('error' in reading)
    findings.push(
      createFinding('FAIL', 'doctor-config', 'config', reading.error),
    );
  findings.push(await servingFinding(projectDir, url, reading));
  let base: string;
  try {
    base = await docsBase(projectDir);
  } catch (error) {
    findings.push(
      createFinding(
        'WARN',
        'doctor-docs',
        'docs',
        'cannot be read: ' + reasonOf(error),
      ),
    );
    return findings;
  }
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
  const url = args.string('--url');
  if (url !== null && !/^https?:\/\//.test(url))
    throw new UsageError(
      '--url needs an origin such as http://localhost:5173\n' + USAGE,
    );
  const diagnosed = await diagnose(projectDir, url);
  if (args.has('--write'))
    diagnosed.push(await writeDesignConfig(projectDir, url));
  const findings = applyAccepted(diagnosed, await acceptOf(projectDir));
  if (args.has('--json'))
    io.stdout(JSON.stringify({ projectDir, findings }, null, 2));
  else {
    io.stdout('doctor ' + projectDir);
    await printFindings(io, findings, projectDir);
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

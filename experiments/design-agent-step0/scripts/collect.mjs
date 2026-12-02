// Measures the screen runs, one after the other: runs/<brand>/<variant>/<screen>/ gets its
// deterministic checks (check.json), its browser captures (shots/<brand>/<variant>/<screen>/ with
// capture.json) and the gaps of its notes.json, which rebuild its lines of log/gaps.jsonl. The consumer
// template, the specimen, the theme and smoke checks are not screens. A failing capture is recorded
// and the loop goes on. log/summary.json holds one entry per measured run. Run:
// node scripts/collect.mjs [--only <brand>/<variant>/<screen>]. Calling it again gives the same files:
// the gap lines of the screen runs are rebuilt from their notes, never appended.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { captureRun } from './capture.mjs';
import { checkRun, RULE_IDS } from './check-run.mjs';
import { EXPERIMENT_ROOT } from './new-run.mjs';

export const BRANDS = ['brindille', 'halde'];
export const VARIANTS = ['v1', 'v2', 'v3', 'v4'];
// Directories under runs/<brand>/<variant>/ that are not screens.
export const NOT_SCREENS = new Set([
  'template',
  'specimen',
  'theme-check',
  'smoke',
]);

const USAGE =
  'usage: node scripts/collect.mjs [--only <brand>/<variant>/<screen>]';

export function parseArgs(argv) {
  if (argv.length === 0) return { only: null };
  if (argv.length === 2 && argv[0] === '--only' && argv[1])
    return { only: argv[1] };
  throw new Error(USAGE);
}

// The content of a file, or fallback when the file does not exist.
async function readOr(path, fallback) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function entriesOf(dir) {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

function describeRun(root, brand, variant, screen) {
  return {
    brand,
    variant,
    screen,
    key: `${brand}/${variant}/${screen}`,
    runDir: join(root, 'runs', brand, variant, screen),
  };
}

// Every screen run under runs/, brand by brand, variant by variant, screen by screen.
export async function listScreenRuns(root) {
  const runs = [];
  for (const brand of BRANDS) {
    for (const variant of VARIANTS) {
      const screens = (await entriesOf(join(root, 'runs', brand, variant)))
        .filter((entry) => entry.isDirectory() && !NOT_SCREENS.has(entry.name))
        .map((entry) => entry.name)
        .sort();
      for (const screen of screens)
        runs.push(describeRun(root, brand, variant, screen));
    }
  }
  return runs;
}

function countFindings(findings) {
  const counts = Object.fromEntries(RULE_IDS.map((id) => [id, 0]));
  for (const finding of findings) counts[finding.rule] += 1;
  return counts;
}

// Runs the checks of one run, writes its check.json and resolves the count per rule.
async function checkOne(run) {
  const findings = await checkRun(run.runDir);
  await writeJson(join(run.runDir, 'check.json'), findings);
  return countFindings(findings);
}

// Captures one run into shots/ and writes its capture.json; resolves the parts of the report that
// the summary keeps.
async function captureOne(run, root) {
  const outDir = join(root, 'shots', run.brand, run.variant, run.screen);
  const report = await captureRun(run.runDir, outDir);
  await writeJson(join(outDir, 'capture.json'), report);
  return {
    failures: report.failures,
    consoleErrors: report.consoleErrors.length,
    overflowX: report.overflowX,
    blank: report.blank,
  };
}

// Measures one run. A step that throws is recorded in the entry's error and the loop goes on.
async function measureRun(run, root) {
  const entry = { findings: null, capture: null };
  const errors = [];
  try {
    entry.findings = await checkOne(run);
  } catch (error) {
    errors.push(`check: ${error.message}`);
  }
  try {
    entry.capture = await captureOne(run, root);
  } catch (error) {
    errors.push(`capture: ${error.message}`);
  }
  if (errors.length > 0) entry.error = errors.join('; ');
  return entry;
}

// The gaps of one run's notes.json, each labelled with the run's key: the directory is the run's
// identity. A run without notes.json has none; a notes file that is not valid JSON throws.
async function readGaps(run) {
  const text = await readOr(join(run.runDir, 'notes.json'), null);
  if (text === null) return [];
  const gaps = JSON.parse(text).gaps ?? [];
  return gaps.map((gap) => {
    const { run: _label, ...fields } = gap;
    return { run: run.key, ...fields };
  });
}

// The lines to write to gaps.jsonl: its lines except those of the runs being rebuilt, then the gaps of
// those runs. A line that is not JSON is kept as it is.
export function mergeGapLines(existingText, { replaceKeys, gaps }) {
  const kept = existingText
    .split('\n')
    .filter((line) => line.trim() !== '' && !isRebuilt(line, replaceKeys));
  return [...kept, ...gaps.map((gap) => JSON.stringify(gap))]
    .map((line) => `${line}\n`)
    .join('');
}

function isRebuilt(line, replaceKeys) {
  try {
    return replaceKeys.has(JSON.parse(line).run);
  } catch {
    return false;
  }
}

async function rebuildGaps(root, runs) {
  const gapsPath = join(root, 'log', 'gaps.jsonl');
  const existing = await readOr(gapsPath, '');
  const gaps = [];
  for (const run of runs) gaps.push(...(await readGaps(run)));
  const replaceKeys = new Set(runs.map((run) => run.key));
  await writeFile(gapsPath, mergeGapLines(existing, { replaceKeys, gaps }));
}

function sortedByKey(entries) {
  return Object.fromEntries(
    Object.keys(entries)
      .sort()
      .map((key) => [key, entries[key]]),
  );
}

// Measures the screen runs under root (all of them, or the one named by only) and writes
// log/summary.json and log/gaps.jsonl. onRun is called with each measured run's key and entry.
// Resolves the summary as written.
export async function collect({
  root = EXPERIMENT_ROOT,
  only = null,
  onRun = () => {},
} = {}) {
  const runs = await listScreenRuns(root);
  const selected =
    only === null ? runs : runs.filter((run) => run.key === only);
  if (only !== null && selected.length === 0)
    throw new Error(`no screen run "${only}" under ${join(root, 'runs')}`);

  const logDir = join(root, 'log');
  await mkdir(logDir, { recursive: true });
  const summaryPath = join(logDir, 'summary.json');
  const summary =
    only === null ? {} : JSON.parse(await readOr(summaryPath, '{}'));
  for (const run of selected) {
    const entry = await measureRun(run, root);
    summary[run.key] = entry;
    onRun(run.key, entry);
  }
  const sorted = sortedByKey(summary);
  await writeJson(summaryPath, sorted);
  await rebuildGaps(root, runs);
  return sorted;
}

function report(key, entry) {
  const total =
    entry.findings === null
      ? 'checks failed'
      : `${Object.values(entry.findings).reduce((sum, n) => sum + n, 0)} findings`;
  const capture =
    entry.capture === null
      ? 'capture not run'
      : entry.capture.failures.length === 0
        ? 'capture ok'
        : `capture failed (${entry.capture.failures.length})`;
  console.log(`${key}: ${total}, ${capture}`);
  if (entry.capture)
    for (const failure of entry.capture.failures)
      console.error(`capture failed: ${key}: ${failure}`);
  if (entry.error) console.error(`${key}: ${entry.error}`);
}

async function main() {
  let only;
  try {
    ({ only } = parseArgs(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  let hadError = false;
  try {
    await collect({
      only,
      onRun: (key, entry) => {
        hadError ||= entry.error !== undefined;
        report(key, entry);
      },
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  process.exitCode = hadError ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

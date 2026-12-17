// Tells the agent, at the start of a session and before each prompt, which pages of the site changed outside its
// work: it runs `udixio-design site-map` in a project that has a site map (design/site/) and the CLI installed (with
// `--changed` before a message, which reads only the dev server's journal of changes), and passes on its `stale` and
// `unmapped` lines. Silent otherwise, and never blocks: a hook that fails says nothing.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE_MAP_DIR = 'design/site';
const CLI = 'node_modules/@udixio/design-check/dist/cli.js';
const CHANGE = /^(stale|unmapped) /;
const TIMEOUT_MS = 10000;

/** The lines of site-map's output that say the code changed outside the work. */
export function changeLines(output) {
  return output.split('\n').filter((line) => CHANGE.test(line));
}

/** The hook's answer for those lines, or null when there are none. */
export function hookOutput(event, lines) {
  if (lines.length === 0) return null;
  return {
    hookSpecificOutput: {
      hookEventName: event,
      additionalContext:
        'The site changed outside this work since its map was written (design-check site-map):\n' +
        lines.join('\n') +
        '\nBefore relying on the site map, rewrite the map of each page named here from its code and stamp it ' +
        '(design skill, references/site-map.md).',
    },
  };
}

function siteMapOutput(project, modeArgs) {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [join(project, CLI), 'site-map', ...modeArgs, '--project', project],
      { timeout: TIMEOUT_MS },
      (_error, stdout) => resolve(stdout ?? ''),
    );
  });
}

async function main() {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return;
  }
  const project = input.cwd || process.cwd();
  if (
    !existsSync(join(project, SITE_MAP_DIR)) ||
    !existsSync(join(project, CLI))
  )
    return;
  const event = input.hook_event_name || 'UserPromptSubmit';
  // A session starts with every page compared; then each message reads only what the dev server's journal recorded.
  const modeArgs = event === 'SessionStart' ? [] : ['--changed'];
  const answer = hookOutput(
    event,
    changeLines(await siteMapOutput(project, modeArgs)),
  );
  if (answer) process.stdout.write(JSON.stringify(answer));
}

if (import.meta.url === `file://${process.argv[1]}`) await main();

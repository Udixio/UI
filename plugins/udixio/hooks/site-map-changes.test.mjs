import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('./site-map-changes.mjs', import.meta.url));

// A project whose installed CLI prints the given site-map output: the CLI is a separate program, so it is stood in.
function project({ siteMap = true, cli = true, output = '' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'site-map-hook-'));
  if (siteMap) mkdirSync(join(dir, 'design/site'), { recursive: true });
  if (cli) {
    const bin = join(dir, 'node_modules/@udixio/design-check/dist');
    mkdirSync(bin, { recursive: true });
    writeFileSync(
      join(bin, 'cli.js'),
      `process.stdout.write(${JSON.stringify(output)});`,
    );
  }
  return dir;
}

const runHook = (cwd, event = 'UserPromptSubmit') =>
  execFileSync(process.execPath, [HOOK], {
    input: JSON.stringify({ cwd, hook_event_name: event }),
  }).toString();

test('passes on the pages changed outside the work', () => {
  const dir = project({
    output:
      'stale security: src/pages/Security.tsx changed since the map was written\nrepeat "x": stated in full on a, b\nunmapped src/pages/New.tsx: no page map reads it\nsite map: 7 pages, 3 findings\n',
  });
  const answer = JSON.parse(runHook(dir, 'SessionStart'));
  assert.equal(answer.hookSpecificOutput.hookEventName, 'SessionStart');
  const context = answer.hookSpecificOutput.additionalContext;
  assert.match(context, /stale security: src\/pages\/Security\.tsx/);
  assert.match(context, /unmapped src\/pages\/New\.tsx/);
  assert.doesNotMatch(context, /repeat/);
  rmSync(dir, { recursive: true, force: true });
});

test('says nothing when the map matches the code', () => {
  const dir = project({ output: 'site map: 7 pages, all match the code\n' });
  assert.equal(runHook(dir), '');
  rmSync(dir, { recursive: true, force: true });
});

test('says nothing in a project without a site map or without the CLI', () => {
  for (const options of [{ siteMap: false }, { cli: false }]) {
    const dir = project({ ...options, output: 'stale home: x changed\n' });
    assert.equal(runHook(dir), '');
    rmSync(dir, { recursive: true, force: true });
  }
});

test('finds a project with a site map in a subfolder of the session', () => {
  const dir = project({ output: 'stale home: src/pages/Home.tsx changed\n' });
  const root = mkdtempSync(join(tmpdir(), 'site-map-root-'));
  renameSync(dir, join(root, 'web'));
  const context = JSON.parse(runHook(root)).hookSpecificOutput
    .additionalContext;
  assert.match(context, /In .*web:\nstale home/);
  rmSync(root, { recursive: true, force: true });
});

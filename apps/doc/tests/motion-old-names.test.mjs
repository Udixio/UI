// The ratchet of the old motion names (spec §7.4, D4; plan D6, D8, D9, D16). No tracked file of the docs, of the
// motion documentation or of the MCP's bundled copy holds an old name outside the two lists of
// motion-old-names.allowed.json, except the research archive (ARCHIVE below): "permanent" (a line kept for ever, with its reason) and "pending" (a file still to
// clean, with the ids it holds). A cleaned file leaves "pending"; a listed file that no longer holds its ids fails,
// so the lists only shrink. A file in "pending" stays listed while it holds one of its ids, even a new use of it: the
// cleaning task removes the file once it holds none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { REPO, trackedFiles } from './tracked-files.mjs';
import { OLD_NAMES, isBinary, scanText } from './old-names.mjs';

const ALLOWED = JSON.parse(
  readFileSync(
    new URL('./motion-old-names.allowed.json', import.meta.url),
    'utf8',
  ),
);

// The directories the ratchet reads, tracked files only. The MCP's bundled copy is read where git tracks it
// (src/lib/bundled); src/bundled is ignored by git and is not read. motion-api.json is generated and is not read.
const WALKED = ['apps/doc/src', 'docs/motion', 'packages/mcp/src/lib/bundled'];
const GENERATED = new Set(['apps/doc/src/data/motion-api.json']);
// The dated archive of the research rounds: a record of what was decided and tried, not a page a reader uses, so it keeps
// the old names as they were written and is not read. Nothing else under docs/motion is left out.
const ARCHIVE = 'docs/motion/research/';

const readmes = () =>
  readdirSync(join(REPO, 'packages'))
    .map((name) => 'packages/' + name + '/README.md')
    .filter((path) => existsSync(join(REPO, path)));

/** The tracked files the ratchet reads, from the repository root. */
const readFiles = () =>
  trackedFiles(...WALKED, ...readmes()).filter(
    (path) => !GENERATED.has(path) && !path.startsWith(ARCHIVE),
  );

/** The text of a file, or null when it is gone or binary. */
function textOf(path) {
  const file = join(REPO, path);
  if (!existsSync(file)) return null;
  const buffer = readFileSync(file);
  return isBinary(buffer) ? null : buffer.toString('utf8');
}

/** The old names a file holds, one hit per match. */
const hitsOf = (path) => {
  const text = textOf(path);
  return text === null ? [] : scanText(text);
};

const idsOf = (path) => new Set(hitsOf(path).map((hit) => hit.id));

const isPermanent = (path, id) =>
  ALLOWED.permanent.some((entry) => entry.file === path && entry.id === id);

test('no file holds an old name outside the allowed lists', () => {
  const violations = [];
  for (const path of readFiles()) {
    for (const hit of hitsOf(path)) {
      if (isPermanent(path, hit.id)) continue;
      if (ALLOWED.pending[path]?.includes(hit.id)) continue;
      violations.push(
        path +
          ':' +
          hit.line +
          ': ' +
          hit.id +
          ', replaced by ' +
          hit.replacedBy,
      );
    }
  }
  assert.equal(
    violations.length,
    0,
    'old names outside the lists:\n' + violations.join('\n'),
  );
});

test('every pending entry still holds each of its ids', () => {
  const stale = [];
  for (const [path, ids] of Object.entries(ALLOWED.pending)) {
    const held = idsOf(path);
    for (const id of ids) {
      if (!held.has(id))
        stale.push(path + ': ' + id + ' is gone, remove it from pending');
    }
  }
  assert.deepEqual(stale, []);
});

test('every permanent entry still holds its id and has a reason', () => {
  const problems = [];
  for (const { file, id, reason } of ALLOWED.permanent) {
    if (!reason || !reason.trim())
      problems.push(file + ': ' + id + ' has no reason');
    if (!idsOf(file).has(id)) problems.push(file + ': no longer holds ' + id);
  }
  assert.deepEqual(problems, []);
});

test('pending is empty', () => {
  assert.deepEqual(ALLOWED.pending, {});
});

test('the research archive is tracked, read by no walk, and listed by no entry', () => {
  const archived = trackedFiles(ARCHIVE);
  assert.ok(archived.length > 0, 'the archive is tracked');
  assert.ok(
    archived.some((path) => idsOf(path).size > 0),
    'the archive holds old names as written, so the exclusion is needed',
  );
  assert.equal(
    readFiles().filter((path) => path.startsWith(ARCHIVE)).length,
    0,
    'no archived file is read',
  );
  const listed = [
    ...ALLOWED.permanent.map((entry) => entry.file),
    ...Object.keys(ALLOWED.pending),
  ].filter((path) => path.startsWith(ARCHIVE));
  assert.deepEqual(listed, [], 'no entry of the lists names an archived file');
});

test('an untracked file of a walked directory is not listed', () => {
  const probe = 'apps/doc/src/tracked-files-probe.txt';
  writeFileSync(join(REPO, probe), 'probe\n');
  try {
    const tracked = trackedFiles('apps/doc/src');
    assert.ok(tracked.length > 0);
    assert.ok(!tracked.includes(probe));
  } finally {
    rmSync(join(REPO, probe), { force: true });
  }
});

test('the patterns read the old writing and not the new one', () => {
  const idsIn = (text) => [...new Set(scanText(text).map((hit) => hit.id))];
  const cases = [
    ['<Motion name="fade" />', ['name-prop']],
    ['<Motion presence="fade" />', []],
    ["defineMotion('x', { verb: 'appear', keyframes })", ['verb']],
    ['Define a motion with its keyframes, and no verb.', ['verb-word']],
    ['A sequence takes a verb, its steps and options.', ['verb-word']],
    ['Without a verb, the state names the motion.', ['verb-word']],
    ['the verb of the trigger is its name', ['verb-word']],
    ["motion('fade')", ['motion-string']],
    ["attach(el, { presence: 'fade' })", []],
    ['--udx-motion: none', []],
    ['--udx-motion: fade', ['old-css']],
    ['motion-enter-[fade]', []],
    ['motion-[fade]', ['old-css']],
    ['data-motion-presence="entering"', ['old-mark']],
    ['data-motion-phase="entering"', []],
    ["scroll: { motion: 'x', range: 'cover' }", []],
    ["{ verb: 'scrub', range: 'cover' }", ['verb', 'spec-field']],
    ['hover="scale"', ['old-preset']],
    ['hover="grow"', []],
    ['hover:scale-95', []],
    ["motion: 'scale'", ['old-preset']],
    ['layout="reflow"', ['old-preset']],
    ["{ enter: 'slide' }", ['old-preset']],
    ['The `cascade` preset', ['old-preset']],
    ['the slide preset enters from the side', ['old-preset']],
    ['class="motion-enter-[slide]"', ['old-preset']],
    ['--udx-motion-enter: slide', ['old-preset']],
    ['Moves to the previous or the next slide.', []],
    ['Tailwind puts its rules in cascade layers.', []],
    ["getMotion(el, 'loop')", ['old-api']],
    ["getBinding(el, 'loop')?.handle", []],
    ['[udxHover]="\'scale\'"', ['old-preset']],
    ['udxMotion="fade"', ['udx-motion']],
    ['[udxPresence]="\'fade\'"', []],
    ['data-motion="fade"', ['data-motion']],
    ["presence: { enter: 'rise', exit: 'fade' }", []],
    ["presence={{ exit: 'fade-out' }}", []],
    ['[udxPresence]="{ exit: \'x\' }"', []],
    ["{ exit: 'out-of-flow' }", ['spec-field']],
    ["defineValue('x', { source: 'state', range: [0, 1] })", []],
    ["defineValue('t', { source: 'time', range: [0, 1] })", ['spec-field']],
    ['window.scrollTo({ top: 0 })', []],
    ['scrollTo(el)', ['old-api']],
    ['background-repeat: no-repeat', []],
  ];
  for (const [text, expected] of cases) {
    assert.deepEqual(idsIn(text), expected, text);
  }
  assert.equal(OLD_NAMES.length, 13);
});

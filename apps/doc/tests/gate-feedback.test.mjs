// The maintainer's verdicts on a gate fixture: a save is checked before it is written, and a save keeps the other figures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GATE_REMARK_MAX,
  gateStorageKey,
  readGateSave,
  withGateEntry,
} from '../src/lib/gate-feedback.ts';

const AT = '2026-12-05T10:00:00.000Z';

test('a save names a page, a figure, a verdict and a remark', () => {
  assert.deepEqual(
    readGateSave({
      page: 'step5-triggers',
      figure: 'in-view',
      verdict: 'issue',
      remark: 'jumps',
      at: AT,
    }),
    {
      page: 'step5-triggers',
      figure: 'in-view',
      entry: { verdict: 'issue', remark: 'jumps', at: AT },
    },
  );
});

test('a remark without a verdict is kept', () => {
  assert.equal(
    readGateSave({
      page: 'step5-triggers',
      figure: 'overall',
      verdict: null,
      remark: 'ok',
      at: AT,
    })?.entry.verdict,
    null,
  );
});

test('a save with a name that is not kebab-case, or an unknown verdict, is refused', () => {
  assert.equal(
    readGateSave({
      page: '../etc',
      figure: 'focus',
      verdict: 'ok',
      remark: '',
    }),
    null,
  );
  assert.equal(
    readGateSave({
      page: 'step5-triggers',
      figure: 'Focus',
      verdict: 'ok',
      remark: '',
    }),
    null,
  );
  assert.equal(
    readGateSave({
      page: 'step5-triggers',
      figure: 'focus',
      verdict: 'maybe',
      remark: '',
    }),
    null,
  );
  assert.equal(
    readGateSave({ page: 'step5-triggers', figure: 'focus', verdict: 'ok' }),
    null,
  );
  assert.equal(readGateSave(null), null);
});

test('a long remark is cut, and a missing time is now', () => {
  const save = readGateSave({
    page: 'p',
    figure: 'f',
    verdict: 'ok',
    remark: 'x'.repeat(GATE_REMARK_MAX + 10),
  });
  assert.equal(save?.entry.remark.length, GATE_REMARK_MAX);
  assert.ok(!Number.isNaN(Date.parse(save?.entry.at ?? '')));
});

test('a save sets its figure and keeps the others', () => {
  const first = withGateEntry({}, 'focus', {
    verdict: 'ok',
    remark: '',
    at: AT,
  });
  const both = withGateEntry(first, 'loop', {
    verdict: 'issue',
    remark: 'stutters',
    at: AT,
  });
  assert.deepEqual(Object.keys(both), ['focus', 'loop']);
  assert.equal(
    withGateEntry(both, 'focus', { verdict: 'issue', remark: 'no', at: AT })
      .focus.verdict,
    'issue',
  );
});

test('the browser keeps each figure under its own key', () => {
  assert.notEqual(
    gateStorageKey('step5-triggers', 'focus'),
    gateStorageKey('step5-triggers', 'loop'),
  );
});

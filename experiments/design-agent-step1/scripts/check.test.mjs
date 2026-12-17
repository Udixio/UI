// The gate's order and stopping, with the stages' scripts replaced by a recorder (they are tested on their own).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { runGate, STAGES } from './check.mjs';

function recorder(codes = {}) {
  const calls = [];
  const lines = [];
  return {
    calls,
    lines,
    run: async (script, args) => {
      calls.push([script, ...args]);
      return codes[calls.length] ?? 0;
    },
    log: (line) => lines.push(line),
  };
}

test('the stages run in order: lint, copycheck, theme check, probe desktop light, probe mobile light, probe dark with motion, look', async () => {
  const { run, log, calls } = recorder();
  const result = await runGate('proj', { run, log });
  const project = resolve('proj');
  assert.deepEqual(calls, [
    ['lint.mjs', project],
    ['copycheck.mjs', project],
    ['theme-check.mjs', project],
    ['probe.mjs', project, '--width', '1440'],
    ['probe.mjs', project, '--width', '390'],
    ['probe.mjs', project, '--width', '1440', '--dark', '--motion'],
    ['look.mjs', project],
  ]);
  assert.deepEqual(result, {
    passed: STAGES.map((stage) => stage.name),
    failed: null,
  });
});

test('the gate stops at the first failing stage and names it', async () => {
  const { run, log, calls, lines } = recorder({ 4: 1 });
  const result = await runGate('proj', { run, log });
  assert.equal(calls.length, 4);
  assert.equal(result.failed, 'probe desktop light');
  assert.deepEqual(result.passed, ['lint', 'copycheck', 'theme check']);
  assert.match(
    lines.at(-1),
    /check failed at stage 4\/7: probe desktop light \(exit 1\)/,
  );
});

test('an infrastructure exit of a stage stops the gate too', async () => {
  const { run, log, lines } = recorder({ 1: 3 });
  const result = await runGate('proj', { run, log });
  assert.equal(result.failed, 'lint');
  assert.match(lines.at(-1), /\(exit 3\)/);
});

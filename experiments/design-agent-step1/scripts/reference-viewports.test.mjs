// The viewport of a reference capture: its height comes from one table, and another width gets a default.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewportFor } from './reference-viewports.mjs';

test('a listed width gets its height from the table', () => {
  assert.deepEqual(viewportFor(1440), { width: 1440, height: 900 });
  assert.deepEqual(viewportFor(1280), { width: 1280, height: 800 });
  assert.deepEqual(viewportFor(1024), { width: 1024, height: 768 });
  assert.deepEqual(viewportFor(768), { width: 768, height: 1024 });
  assert.deepEqual(viewportFor(390), { width: 390, height: 844 });
});

test('another width gets 900, or 844 under 600 pixels', () => {
  assert.equal(viewportFor(1200).height, 900);
  assert.equal(viewportFor(600).height, 900);
  assert.equal(viewportFor(599).height, 844);
  assert.equal(viewportFor(360).height, 844);
});

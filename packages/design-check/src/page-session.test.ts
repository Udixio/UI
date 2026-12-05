// The page session's viewport of each width, which needs no browser.
import assert from 'node:assert/strict';
import { it } from 'vitest';
import { usualHeightOf, viewportFor } from './page-session';

it('the viewport of a width is its usual height when the table has one, the phone or desktop height otherwise', () => {
  assert.deepEqual(viewportFor(1024), { width: 1024, height: 768 });
  assert.deepEqual(viewportFor(1280), { width: 1280, height: 800 });
  assert.deepEqual(viewportFor(1440), { width: 1440, height: 900 });
  assert.deepEqual(viewportFor(390), { width: 390, height: 844 });
  assert.equal(usualHeightOf(1023), null);
  assert.deepEqual(viewportFor(1100), { width: 1100, height: 900 });
  assert.deepEqual(viewportFor(500), { width: 500, height: 844 });
});

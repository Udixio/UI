// The relations of the DOM paths the sampler gives elements, judged without a browser.
import { it } from 'vitest';
import assert from 'node:assert/strict';
import { areSiblings, isRelated, parentPathOf } from './probe-paths';

const banner =
  'html > body:nth-child(2) > section:nth-child(1) > div:nth-child(1)';
const card =
  'html > body:nth-child(2) > section:nth-child(1) > div:nth-child(2)';
const section = 'html > body:nth-child(2) > section:nth-child(1)';
const otherSection = 'html > body:nth-child(2) > section:nth-child(2)';

it('the parent of a path is the path without its last element', () => {
  assert.equal(parentPathOf(banner), section);
  assert.equal(parentPathOf('html'), '');
});

it('a path is related to itself, to its ancestors and to its descendants, but not to its cousins or siblings', () => {
  assert.equal(isRelated(banner, banner), true);
  assert.equal(isRelated(banner, section), true);
  assert.equal(isRelated(section, banner), true);
  assert.equal(isRelated(banner, card), false);
  assert.equal(isRelated(banner, otherSection), false);
  // A prefix that is not a whole element is not an ancestor: section:nth-child(1) is not section:nth-child(12).
  assert.equal(isRelated(section, section + '0'), false);
});

it('two paths are siblings when they share their parent path', () => {
  assert.equal(areSiblings(banner, card), true);
  assert.equal(areSiblings(banner, otherSection), false);
  assert.equal(areSiblings(banner, section), false);
  assert.equal(areSiblings('html', 'html'), false);
});

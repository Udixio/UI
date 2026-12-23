// The spans of the sampler's clock, judged without a browser.
import { it } from 'vitest';
import assert from 'node:assert/strict';
import { anySpanHas, longestAfter, spanHas } from './probe-spans';

it('a span holds the times from its first sample to its last, both included', () => {
  assert.equal(spanHas([100, 200], 100), true);
  assert.equal(spanHas([100, 200], 200), true);
  assert.equal(spanHas([100, 200], 99), false);
  assert.equal(spanHas([100, 200], 201), false);
});

it('anySpanHas is true when one of the spans holds the time', () => {
  assert.equal(
    anySpanHas(
      [
        [0, 10],
        [50, 60],
      ],
      55,
    ),
    true,
  );
  assert.equal(
    anySpanHas(
      [
        [0, 10],
        [50, 60],
      ],
      30,
    ),
    false,
  );
  assert.equal(anySpanHas([], 30), false);
});

it('longestAfter is the longest part of a span from a time on, and nothing without a time', () => {
  assert.equal(
    longestAfter(
      [
        [0, 100],
        [300, 700],
      ],
      50,
    ),
    400,
  );
  assert.equal(longestAfter([[0, 100]], 200), 0);
  assert.equal(longestAfter([[0, 100]], null), 0);
  assert.equal(longestAfter([], 0), 0);
});

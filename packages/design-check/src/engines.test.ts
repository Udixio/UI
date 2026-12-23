import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MIN_NODE, minimumNode, NODE_ENGINE } from './engines';

describe('engines', () => {
  it('reads the Node range of the package from its package.json', () => {
    const manifest = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { engines: { node: string } };
    expect(NODE_ENGINE).toBe(manifest.engines.node);
    expect(MIN_NODE).toEqual(minimumNode(manifest.engines.node));
  });

  it.each([
    ['>=22.18', [22, 18]],
    [' >= 24.1.0 ', [24, 1]],
  ])('takes the oldest version of the range %s', (range, expected) => {
    expect(minimumNode(range)).toEqual(expected);
  });

  it('refuses a range that names no minimum', () => {
    expect(() => minimumNode('^22')).toThrow(/engines.node must be a range/);
  });
});

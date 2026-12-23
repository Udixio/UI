import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The Node range this package runs on, as its package.json states it, such as ">=22.18". */
export const NODE_ENGINE: string = readEngine();

// The package.json one level above this module, in the sources and in the build alike.
function readEngine(): string {
  const manifest = JSON.parse(
    readFileSync(
      fileURLToPath(new URL('../package.json', import.meta.url)),
      'utf8',
    ),
  ) as { readonly engines?: { readonly node?: string } };
  const range = manifest.engines?.node;
  if (range === undefined) throw new Error('package.json has no engines.node');
  return range;
}

/** The oldest version a range such as ">=22.18" admits, as [major, minor]. */
export function minimumNode(range: string): readonly [number, number] {
  const match = /^\s*>=\s*(\d+)\.(\d+)/.exec(range);
  if (match === null)
    throw new Error(
      'engines.node must be a range such as ">=22.18", not ' + range,
    );
  return [Number(match[1]), Number(match[2])];
}

/** The oldest Node this package supports, as [major, minor]. */
export const MIN_NODE: readonly [number, number] = minimumNode(NODE_ENGINE);

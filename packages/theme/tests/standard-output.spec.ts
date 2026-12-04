/**
 * Drift guards for the standard variants.
 *
 * The conformance fixture checks that these variants follow Material's
 * standard output. These snapshots additionally keep the complete output
 * reviewable, including every palette and every semantic role over the shared
 * theme grid.
 */
import { describe, expect, it } from 'vitest';

import { buildGrid, snapshotGrid, STANDARD_VARIANTS } from './helpers/grid.js';

const BUILD_TIMEOUT = 180_000;

describe.each([...STANDARD_VARIANTS])('%s variant output', (variant) => {
  it(
    'stays stable across the grid',
    async () => {
      const grid = await buildGrid([variant]);

      expect(snapshotGrid(grid)).toMatchSnapshot();
    },
    BUILD_TIMEOUT,
  );
});

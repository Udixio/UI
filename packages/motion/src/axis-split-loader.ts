// The hand-over of the axis-split entry (spec §4.3, §3.1.1 E): the entry provides its functions through `provideAxisSplit` when it
// evaluates, the registry reads them through `axisSplitModule`, a call that waits for the entry is kept by `whenAxisSplit` until it
// lands, and `loadAxisSplit` loads the entry. The module is apart from the loaders of the other lazy entries (`feature-loader.ts`):
// every import of the main entry reaches it, so it is in the floor of what a bare import keeps.
import type { splitKeyframes } from './channel-split.js';
import type {
  reconcileSplits,
  reconsiderSplits,
  splitForClaim,
} from './claims/split.js';
import type {
  refreshBridges,
  shownAxisBase,
  splitBaseOf,
} from './claims/split-bridge.js';
import { loader } from './loader.js';

/** The functions of the split per axis, as the axis-split entry provides them once it has evaluated in this copy of the package. */
export type AxisSplitApi = {
  readonly splitForClaim: typeof splitForClaim;
  readonly reconsiderSplits: typeof reconsiderSplits;
  readonly reconcileSplits: typeof reconcileSplits;
  readonly refreshBridges: typeof refreshBridges;
  readonly splitBaseOf: typeof splitBaseOf;
  readonly shownAxisBase: typeof shownAxisBase;
  readonly splitKeyframes: typeof splitKeyframes;
};

let axisSplit: AxisSplitApi | undefined;
const axisSplitWaiters = new Set<() => void>();

/**
 * Called by the axis-split entry when it evaluates: the registry reaches the split through these functions from then on.
 */
export function provideAxisSplit(api: AxisSplitApi): void {
  axisSplit = api;
  const runs = [...axisSplitWaiters];
  axisSplitWaiters.clear();
  // A run that throws does not stop the others: each registry that waited lands on its own, and its error is reported.
  for (const run of runs) {
    try {
      run();
    } catch (error) {
      if (__MOTION_CHECKS__)
        console.error(
          '[@udixio/motion] A registry that waited for the axis-split entry did not land; the other registries land.',
          error,
        );
    }
  }
}

/** The functions of the split per axis, once the axis-split entry has evaluated in this copy of the package. */
export function axisSplitModule(): AxisSplitApi | undefined {
  return axisSplit;
}

/**
 * Calls `run` once the axis-split entry is there: at once when it is, else when the entry evaluates, whichever load brings it in. A
 * failed load drops the calls that wait (see `loadAxisSplit`).
 * @param run - The call to make.
 * @returns The function that drops the call, when it has not been made yet.
 */
export function whenAxisSplit(run: () => void): () => void {
  if (axisSplit !== undefined) {
    run();
    return () => undefined;
  }
  axisSplitWaiters.add(run);
  return () => {
    axisSplitWaiters.delete(run);
  };
}

const axisSplitLoader = /* @__PURE__ */ loader(
  () => import('./axis-split-entry.js'),
);

/**
 * Load the axis-split entry, once. A failed load drops the calls that waited for it, and rejects; a later call tries again once
 * `LOAD_RETRY_MS` has passed.
 */
export const loadAxisSplit = (): Promise<void> =>
  axisSplitLoader().catch((error: unknown) => {
    axisSplitWaiters.clear();
    throw error;
  });

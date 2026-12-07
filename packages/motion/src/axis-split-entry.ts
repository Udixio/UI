// The split per axis, as an entry of its own (spec §4.3; §12, ruling 23): the mechanism of `channel-split.ts` and the split of the
// registry (`claims/split*.ts`). Evaluating it hands the registry its functions through `provideAxisSplit`.
import { splitKeyframes } from './channel-split.js';
import { provideAxisSplit } from './axis-split-loader.js';
import {
  refreshBridges,
  shownAxisBase,
  splitBaseOf,
} from './claims/split-bridge.js';
import {
  reconcileSplits,
  reconsiderSplits,
  splitForClaim,
} from './claims/split.js';

provideAxisSplit({
  splitForClaim,
  reconsiderSplits,
  reconcileSplits,
  refreshBridges,
  splitBaseOf,
  shownAxisBase,
  splitKeyframes,
});

export {
  AXIS_PROPERTIES,
  axisKeyframes,
  bridgeKeyframe,
  registerAxisProperties,
  splitNeeded,
} from './channel-split.js';
export type {
  AxisChannel,
  AxisProperty,
  ChannelTop,
  SplitProperty,
} from './channel-split.js';

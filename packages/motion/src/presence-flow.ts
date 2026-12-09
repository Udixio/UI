// The flow of a presence (its option `flow`, model §3.3): with `flow: 'release'`, its exit takes the element out of the flow, and showing it again puts
// it back. triggers/presence.ts holds one per binding.
import type { TriggerRuntime } from './attach.js';
import { flushLayoutAround, isHtmlElement } from './layout-loader.js';
import { pinOutOfFlow } from './pin.js';

/** The out-of-flow exit of one presence: `leave` as its exit starts, `restore` when it is shown again or removed. */
export interface PresenceFlow {
  /**
   * Takes the box out of the flow as the exit starts, when the presence says `flow: 'release'` (the out-of-flow exit of the old model):
   * the box keeps its place, its neighbours close the gap while it fades. Under reduced motion it stays in the flow, as its exit plays in
   * place then; a presence already out of the flow keeps its pin.
   * @param runtime - The runtime the presence plays with now: its box, its `flow` option and its reduced cause.
   */
  leave(runtime: TriggerRuntime): void;
  /** Puts the box back into the flow, if an exit took it out: its neighbours make room again. */
  restore(): void;
}

/**
 * The flow of one presence: nothing is out of the flow until an exit with `flow: 'release'` takes its box out.
 * @returns The flow, with nothing pinned.
 */
export function presenceFlow(): PresenceFlow {
  /** The box an exit took out of the flow, with the function that puts its inline styles back: set until it is shown again or removed. */
  let pinned: { box: HTMLElement; restore: () => void } | undefined;
  return {
    leave(runtime) {
      const box = runtime.box;
      if (
        pinned !== undefined ||
        runtime.option<string>('flow') !== 'release' ||
        runtime.reducedCause() !== null ||
        !isHtmlElement(box)
      )
        return;
      pinned = { box, restore: pinOutOfFlow(box) };
      flushLayoutAround(box);
    },
    restore() {
      if (pinned === undefined) return;
      const { box, restore } = pinned;
      pinned = undefined;
      restore();
      if (box.isConnected) flushLayoutAround(box);
    },
  };
}

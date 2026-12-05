// What a teardown leaves of a `motion(what, live)` attachment until the run that binds the element again takes it, or a microtask lets it
// go (ruling N7), and the report of a binding that fails: it is never thrown (ruling 16).
import {
  isMotionDevelopment,
  type Attachment as CoreAttachment,
  type MotionElement,
} from '@udixio/motion';

/** The core attachments that a teardown let go, per element, in the order they were let go: the next run takes the first. */
const kept = new WeakMap<MotionElement, CoreAttachment[]>();

/** The elements whose new-writing attachment was torn down: the content they showed is painted already. */
const tornDown = new WeakSet<MotionElement>();

/** Takes the core attachment that a teardown of the element let go first, unless a run has taken it since. */
export function takeKept(element: MotionElement): CoreAttachment | undefined {
  const list = kept.get(element);
  const core = list?.shift();
  if (list?.length === 0) kept.delete(element);
  return core;
}

/**
 * Lets a core attachment go with the teardown of its run: a run that binds the element again takes it over, and when none does, it is
 * detached in a microtask.
 */
export function keepFor(element: MotionElement, core: CoreAttachment): void {
  kept.set(element, [...(kept.get(element) ?? []), core]);
  queueMicrotask(() =>
    contained(() => {
      const list = kept.get(element);
      const index = list?.indexOf(core) ?? -1;
      if (list === undefined || index < 0) return;
      list.splice(index, 1);
      if (list.length === 0) kept.delete(element);
      core.detach();
    }),
  );
}

/**
 * Marks an element as torn down: the content it shows is painted already, so a run that binds it again plays no entry.
 * @param element - The element whose attachment was torn down.
 */
export function markTornDown(element: MotionElement): void {
  tornDown.add(element);
}

/**
 * Whether a run has torn down the attachment of the element before.
 * @param element - The element.
 * @returns Whether it was torn down.
 */
export function wasTornDown(element: MotionElement): boolean {
  return tornDown.has(element);
}

/**
 * Runs an action that an attachment makes outside its binding (a teardown, or a release in a microtask): a throw is reported, and never
 * let out (ruling 16).
 * @param action - What the attachment does.
 */
export function contained(action: () => void): void {
  try {
    action();
  } catch (error) {
    reportFailure(error);
  }
}

/**
 * Reports a failure of a motion on an element, once, in development: the element plays nothing, and the error is the cause.
 * @param error - What the core threw.
 */
export function reportFailure(error: unknown): void {
  if (isMotionDevelopment())
    console.error(
      'Udixio UI: a motion of this element failed, so it plays nothing.',
      error,
    );
}

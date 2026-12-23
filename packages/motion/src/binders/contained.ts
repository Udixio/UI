import type { MotionElement } from '../contract.js';
import { reportTriggerFailure } from '../trigger-failure.js';
import type { Trigger } from '../trigger.js';

/** Where a defined trigger sits: its element, its name, and whether development reports its failures. */
export interface TriggerSite {
  readonly element: Element;
  readonly name: string;
  readonly development: boolean;
}

/** The watch of a trigger of any contract, as the binders call it: the set they pass, and the options they give. */
type Watch = (
  element: MotionElement,
  set: (...args: unknown[]) => void,
  options: unknown,
  development?: boolean,
) => () => void;

/**
 * Contains the failures of a defined trigger (spec §4.1). A watch that throws as it starts throws to its binder, which does not bind the
 * trigger. A set that fails after the start, and a stop that throws, are reported once per element and trigger, and do not reach the
 * caller. Every other member of the trigger, such as its `timeline` or its `range`, is read as the app defined it.
 * @param trigger - The trigger the app defined.
 * @param site - Where the trigger sits, for its report.
 * @returns The trigger, with its watch contained.
 */
export function containedTrigger<T extends Trigger>(
  trigger: T,
  site: TriggerSite,
): T {
  const source = trigger as unknown as { readonly watch: Watch };
  const watch: Watch = (element, set, options, development) => {
    let starting = true;
    let live = true;
    const guarded = (...args: unknown[]): void => {
      if (!live) return;
      try {
        set(...args);
      } catch (error) {
        // During the start the error is the start's own: the binder receives it and does not bind the trigger.
        if (starting) throw error;
        reportTriggerFailure(site.element, site.name, error, site.development);
      }
    };
    let stop: () => void;
    try {
      stop = source.watch(element, guarded, options, development);
    } catch (error) {
      // A failed start leaves nothing listening: a set that a listener it left behind makes reaches no binder.
      live = false;
      throw error;
    } finally {
      starting = false;
    }
    return () => {
      try {
        stop();
      } catch (error) {
        reportTriggerFailure(site.element, site.name, error, site.development);
      }
    };
  };
  // The prototype keeps the other members of the trigger, which the binders call as methods of it.
  return Object.create(trigger, {
    watch: { value: watch, enumerable: true },
  }) as T;
}

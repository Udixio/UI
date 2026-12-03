// The reading of the trigger attributes of the markup (spec §3.10), the one module that reads them. It is the `attributes` entry: the
// scanner loads it with the engine the first time it meets a trigger attribute, so a page written in React, Angular or Svelte never
// loads it. The built-in triggers are named here; a defined trigger is looked up through the `resolve` the caller gives.
import type { Attached } from './attach.js';
import type { BuiltInTrigger } from './built-in-triggers.js';
import { restoreTargetOf } from './focus.js';
import { OLD_PRESENCE_MARKS } from './presence-state.js';

/** Looks up a defined trigger by name: the options it declared, or undefined when no trigger is defined under the name. */
export type TriggerLookup = (
  name: string,
) => { readonly options?: readonly string[] } | undefined;

/** What a reading takes: where its messages go, and the default of `presence-enter-on-attach`. */
export interface ReadOptions {
  /** Receives a message in development: an undeclared option, a boolean that is neither `true` nor `false`, a selector that matches nothing. */
  readonly report?: (message: string) => void;
  /** Whether an attached presence plays its entry when `presence-enter-on-attach` is absent. Default: true. */
  readonly enterOnAttach?: boolean;
}

type Report = (message: string) => void;

const PREFIX = 'data-motion-';

/** A message for the console, with the package's prefix. */
const note = (text: string): string => `[@udixio/motion] ${text}`;

/** The built-in triggers and the options each takes in HTML: the suffixes after `data-motion-<trigger>-`. */
export const BUILT_IN_OPTIONS: Readonly<
  Record<
    Extract<BuiltInTrigger, 'presence' | 'hover' | 'press' | 'scroll'>,
    readonly string[]
  >
> = {
  presence: ['exit', 'enter-on-attach'],
  hover: [],
  press: [],
  scroll: ['range', 'axis', 'track', 'container'],
};

/**
 * The exact names of the attributes the markup gives the triggers: those of the built-in triggers and of their options, then, for each
 * defined trigger, its attribute and those of the options it declares. The scanner observes them once this entry has landed.
 * @param defined - The defined triggers, by name, with the options each declares.
 * @returns The names, each trigger before its options.
 */
export function attributeNames(
  defined: ReadonlyMap<string, readonly string[]>,
): string[] {
  const builtIn = Object.entries(BUILT_IN_OPTIONS).flatMap(
    ([trigger, options]) => [
      `${PREFIX}${trigger}`,
      ...options.map((option) => `${PREFIX}${trigger}-${option}`),
    ],
  );
  const declared = [...defined].flatMap(([name, options]) => [
    `${PREFIX}${name}`,
    ...options.map((option) => `${PREFIX}${name}-${option}`),
  ]);
  return [...builtIn, ...declared];
}

/**
 * Reads the trigger attributes of an element (spec §3.10): the built-in triggers and the defined ones, with their options. An old
 * presence mark (`data-motion-presence` holding `entering`, `present` or `exiting`) is not a trigger. A `restoreFocus` reads its
 * selector when the exit starts, so that a change of the attribute needs no new reading.
 * @param element - The element.
 * @param resolve - The defined trigger of a name, or undefined.
 * @param options - Where the messages go, and the default of `presence-enter-on-attach`.
 * @returns What `attach` takes, or null when the element has no trigger attribute.
 */
export function readTriggerAttributes(
  element: Element,
  resolve: TriggerLookup,
  options: ReadOptions = {},
): Attached | null {
  const report: Report = options.report ?? (() => undefined);
  reportUnknownOptions(element, report);
  const presence = presenceOf(element, report, options.enterOnAttach ?? true);
  const hover = wordOf(element, 'hover');
  const press = wordOf(element, 'press');
  const scroll = scrollOf(element, report);
  const triggers = definedOf(element, resolve, report);
  const description: Attached = {
    ...(presence === undefined
      ? {}
      : { presence, present: !element.hasAttribute('hidden') }),
    ...(hover === undefined ? {} : { hover }),
    ...(press === undefined ? {} : { press }),
    ...(scroll === undefined ? {} : { scroll }),
    ...(triggers === undefined ? {} : { triggers }),
  };
  return Object.keys(description).length === 0 ? null : description;
}

/** The trimmed value of `data-motion-<suffix>`, or undefined when the attribute is absent or empty. */
function wordOf(element: Element, suffix: string): string | undefined {
  return element.getAttribute(`${PREFIX}${suffix}`)?.trim() || undefined;
}

/** The value of a boolean attribute: the attribute alone is `true`; anything but `true` or `false` is reported and ignored. */
function flagOf(
  element: Element,
  suffix: string,
  report: Report,
): boolean | undefined {
  const value = element.getAttribute(`${PREFIX}${suffix}`);
  if (value === null) return undefined;
  const word = value.trim();
  if (word === '' || word === 'true') return true;
  if (word === 'false') return false;
  report(
    note(
      `${PREFIX}${suffix}="${value}" is not "true" or "false": the default applies.`,
    ),
  );
  return undefined;
}

/** A range written as two offsets, split on the comma; any other range is kept as it is. */
function rangeOf(word: string): string | readonly [string, string] {
  const parts = word.split(',').map((part) => part.trim());
  return parts.length === 2 ? [parts[0], parts[1]] : word;
}

/** The scroller of `data-motion-scroll-container`, looked up in the document; a selector that matches nothing is reported. */
function containerOf(element: Element, report: Report): Element | undefined {
  const selector = wordOf(element, 'scroll-container');
  if (selector === undefined) return undefined;
  let found: Element | null = null;
  try {
    found = element.ownerDocument.querySelector(selector);
  } catch {
    // An invalid selector matches no element, as one that matches nothing does.
  }
  if (found === null)
    report(
      note(
        `${PREFIX}scroll-container="${selector}" matches no element: the default applies.`,
      ),
    );
  return found ?? undefined;
}

/** The presence of an element: its entry and its exit by name; undefined when it names neither. */
function presenceOf(element: Element, report: Report, entering: boolean) {
  const enter = wordOf(element, 'presence');
  const exit = wordOf(element, 'presence-exit');
  const motion =
    enter !== undefined && !OLD_PRESENCE_MARKS.has(enter) ? enter : undefined;
  if (motion === undefined && exit === undefined) return undefined;
  return {
    ...(motion === undefined ? {} : { enter: motion }),
    ...(exit === undefined ? {} : { exit }),
    enterOnAttach:
      flagOf(element, 'presence-enter-on-attach', report) ?? entering,
    restoreFocus: restoreTargetOf(element, report),
  };
}

/** The scroll of an element: its motion, and its options when it gives any; undefined without a motion. */
function scrollOf(element: Element, report: Report): Attached['scroll'] {
  const motion = wordOf(element, 'scroll');
  if (motion === undefined) return undefined;
  const range = wordOf(element, 'scroll-range');
  const axis = wordOf(element, 'scroll-axis');
  const track = wordOf(element, 'scroll-track');
  const container = containerOf(element, report);
  if (
    range === undefined &&
    axis === undefined &&
    track === undefined &&
    container === undefined
  )
    return motion;
  return {
    motion,
    ...(range === undefined ? {} : { range: rangeOf(range) }),
    ...(axis === undefined ? {} : { axis }),
    ...(track === undefined ? {} : { track }),
    ...(container === undefined ? {} : { container }),
  } as Attached['scroll'];
}

/** Reports an attribute that its trigger does not take as an option: the attribute is ignored. */
function notAnOption(
  name: string,
  trigger: string,
  takes: readonly string[],
  report: Report,
): void {
  report(
    note(
      `"${name}" is not an option of ${trigger}, which takes ${listOf(takes)}: ignored.`,
    ),
  );
}

/** The options of a trigger, for a message. */
const listOf = (words: readonly string[]): string =>
  words.map((word) => `"${word}"`).join(', ') || 'no option';

/** Reports each attribute of a built-in trigger that is not one of its options: it is ignored. */
function reportUnknownOptions(element: Element, report: Report): void {
  for (const { name } of Array.from(element.attributes)) {
    for (const [trigger, options] of Object.entries(BUILT_IN_OPTIONS)) {
      const head = `${PREFIX}${trigger}-`;
      if (name.startsWith(head) && !options.includes(name.slice(head.length)))
        notAnOption(name, trigger, options, report);
    }
  }
}

/**
 * The defined trigger an attribute belongs to, by the rest of its name: the name itself, or the longest defined name before an option
 * (`data-motion-card-lift-speed` belongs to `card-lift` when that is defined, else to `card`).
 */
function ownerOf(
  rest: string,
  resolve: TriggerLookup,
):
  | { trigger: string; option?: string; declared: readonly string[] }
  | undefined {
  const named = resolve(rest);
  if (named !== undefined)
    return { trigger: rest, declared: named.options ?? [] };
  for (
    let at = rest.lastIndexOf('-');
    at > 0;
    at = rest.lastIndexOf('-', at - 1)
  ) {
    const trigger = rest.slice(0, at);
    const found = resolve(trigger);
    if (found !== undefined)
      return {
        trigger,
        option: rest.slice(at + 1),
        declared: found.options ?? [],
      };
  }
  return undefined;
}

/** The defined triggers of an element: each by its motion, with the options it declares that the element gives. */
function definedOf(
  element: Element,
  resolve: TriggerLookup,
  report: Report,
): Attached['triggers'] {
  const motions = new Map<string, string>();
  const values = new Map<string, Record<string, string>>();
  for (const { name, value } of Array.from(element.attributes)) {
    if (!name.startsWith(PREFIX)) continue;
    const owner = ownerOf(name.slice(PREFIX.length), resolve);
    if (owner === undefined) continue;
    if (owner.option === undefined) {
      if (value.trim() !== '') motions.set(owner.trigger, value.trim());
    } else if (owner.declared.includes(owner.option)) {
      values.set(owner.trigger, {
        ...values.get(owner.trigger),
        [owner.option]: value,
      });
    } else {
      notAnOption(name, owner.trigger, owner.declared, report);
    }
  }
  if (motions.size === 0) return undefined;
  return Object.fromEntries(
    [...motions].map(([trigger, motion]) => {
      const own = values.get(trigger);
      return [trigger, own === undefined ? motion : { motion, ...own }];
    }),
  ) as Attached['triggers'];
}

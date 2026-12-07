// The reading of the trigger attributes of the markup (spec §3.10, §3.11), the one module that reads them. It is the `attributes` entry: the
// scanner loads it with the engine the first time it meets a trigger attribute, so a page written in React, Angular or Svelte never loads
// it. The built-in triggers are named by `built-in-triggers.ts`; a defined trigger is looked up through the `resolve` the caller gives.
//
// The app states (spec §3.3) are written with `data-motion-state`, which the element carries even when it is empty (the scanner finds the
// element by it), and with one `data-motion-state-<name>` per state, whose value is the motion of that state. The words of
// `data-motion-state` are the names held. Without a `data-motion-state-<name>` on the element, `data-motion-state` keeps its old sense,
// and nothing here reads it.
import type { Attached } from './attach.js';
import {
  MARKUP_OPTIONS,
  MARKUP_TARGETS,
  type MarkupTrigger,
} from './built-in-triggers.js';
import { restoreTargetOf } from './focus.js';
import {
  choice,
  choiceOf,
  elementOf,
  flagOf,
  listOf,
  type OptionReader,
  note,
  PREFIX,
  rawOf,
  type Report,
  wordOf,
} from './html-options.js';
import { STATE_ATTRIBUTE, STATE_PREFIX } from './html-states.js';
import { motionManifestBase, NAME_PATTERN } from './manifest-contract.js';
import { OLD_PRESENCE_MARKS } from './presence-state.js';
import { clampAmount } from './viewport.js';

/** Looks up a defined trigger by name: the options it declared, or undefined when no trigger is defined under the name. */
export type TriggerLookup = (
  name: string,
) => { readonly options?: readonly string[] } | undefined;

/** What a reading takes: where its messages go, and the default of `presence-enter-on-attach`. */
export interface ReadOptions {
  /** Receives a message in development: an undeclared option, a word that is not one of an option's words, a selector that matches nothing. */
  readonly report?: (message: string) => void;
  /** Whether an attached presence plays its entry when `presence-enter-on-attach` is absent. Default: true. */
  readonly enterOnAttach?: boolean;
}

/** The built-in triggers and the options each takes in HTML: the suffixes after `data-motion-<trigger>-`. Written in `built-in-triggers.ts`. */
export const BUILT_IN_OPTIONS: Readonly<
  Record<MarkupTrigger, readonly string[]>
> = MARKUP_OPTIONS;

/** The words of the enumerated options that no manifest domain gives: the end of a play, and the axes of a pointer. */
const AT_END = ['release', 'keep'] as const;
const POINTER_AXES = ['x', 'y'] as const;

/** The targets: an element whose only attributes are targets has no trigger, and reads as nothing (spec §3.10). */
const TARGET_KEYS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  'stagger',
  'split',
  'shared',
]);

/**
 * The exact names of the attributes the markup gives the triggers: those of the built-in triggers and of their options, then those of the
 * targets, then, for each defined trigger, its attribute and those of the options it declares. The scanner observes them once this entry
 * has landed.
 * @param defined - The defined triggers, by name, with the options each declares.
 * @returns The names, each trigger before its options.
 */
export function attributeNames(
  defined: ReadonlyMap<string, readonly string[]>,
): string[] {
  const builtIn = Object.entries(BUILT_IN_OPTIONS).flatMap(namesWithOptions);
  const targets = Object.entries(MARKUP_TARGETS).flatMap(namesWithOptions);
  const declared = [...defined].flatMap(namesWithOptions);
  return [...builtIn, ...targets, ...declared];
}

/** The attribute of a trigger or a target, then the attribute of each of its options. */
function namesWithOptions([name, options]: readonly [
  string,
  readonly string[],
]): string[] {
  return [
    `${PREFIX}${name}`,
    ...options.map((option) => `${PREFIX}${name}-${option}`),
  ];
}

/**
 * Reads the trigger attributes of an element (spec §3.10, §3.11): the built-in triggers and the defined ones, with their options, the app
 * states, and the target. An old presence mark (`data-motion-presence` holding `entering`, `present` or `exiting`) is not a trigger. A
 * `restoreFocus` reads its selector when the exit starts, so that a change of the attribute needs no new reading. A target with no trigger
 * reads as nothing.
 * @param element - The element.
 * @param resolve - The defined trigger of a name, or undefined.
 * @param options - Where the messages go, and the default of `presence-enter-on-attach`.
 * @returns What `attach` takes, or null when the element has no trigger.
 */
export function readTriggerAttributes(
  element: Element,
  resolve: TriggerLookup,
  options: ReadOptions = {},
): Attached | null {
  const report: Report = options.report ?? (() => undefined);
  reportUnknownOptions(element, resolve, report);
  const presence = presenceOf(element, report, options.enterOnAttach ?? true);
  const description = compact({
    presence,
    present:
      presence === undefined ? undefined : !element.hasAttribute('hidden'),
    hover: motionOf(element, 'hover', report),
    press: motionOf(element, 'press', report),
    focus: motionOf(element, 'focus', report),
    ...statesOf(element, report),
    scroll: scrollOf(element, report),
    change: motionOf(element, 'change', report),
    inView: motionOf(element, 'in-view', report),
    pointer: motionOf(element, 'pointer', report),
    loop: loopOf(element, report),
    layout: layoutOf(element, report),
    triggers: definedOf(element, resolve, report),
    stagger: staggerOf(element, report),
    split: choiceOf(element, 'split', motionManifestBase.domains.split, report),
    shared: sharedOf(element, report),
  });
  return Object.keys(description).every((key) => TARGET_KEYS.has(key))
    ? null
    : (description as Attached);
}

/** The entries whose value is given: an undefined value is no entry. */
function compact(entries: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(entries).filter(([, value]) => value !== undefined),
  );
}

/** One option of a built-in trigger: the property of the trigger it fills, and how its attribute is read. */
interface OptionRow {
  readonly key: string;
  readonly read: OptionReader;
}

/** The area of a pointer: the word `window`, or the element that a selector names. */
const areaOf: OptionReader = (element, suffix, report) =>
  wordOf(element, suffix) === 'window'
    ? 'window'
    : elementOf(element, suffix, report);

/**
 * The amount of a view (spec §3.6): a number, clamped into 0 to 1 as `attach` clamps it, and reported when it is changed. A value that
 * is not a number gives the default, as any other option does.
 */
const amountOf: OptionReader = (element, suffix, report) => {
  const value = element.getAttribute(`${PREFIX}${suffix}`);
  if (value === null) return undefined;
  const word = value.trim();
  const amount = word === '' ? Number.NaN : Number(word);
  if (!Number.isFinite(amount)) {
    report(
      note(
        `${PREFIX}${suffix}="${value}" is not a number: the default applies.`,
      ),
    );
    return undefined;
  }
  const read = clampAmount(amount);
  if (read !== amount)
    report(
      note(
        `${PREFIX}${suffix}="${value}" is not from 0 to 1: it is read as ${read}.`,
      ),
    );
  return read;
};

/** The options that a built-in trigger of the markup takes, by trigger and suffix. */
function optionRows(): Partial<
  Record<MarkupTrigger, Record<string, OptionRow>>
> {
  return {
    hover: { hold: { key: 'hold', read: flagOf } },
    press: { hold: { key: 'hold', read: flagOf } },
    focus: {
      within: { key: 'within', read: flagOf },
      hold: { key: 'hold', read: flagOf },
    },
    change: {
      watch: { key: 'watch', read: rawOf },
      interrupt: {
        key: 'interrupt',
        read: choice(motionManifestBase.domains.interrupt),
      },
      'at-end': { key: 'atEnd', read: choice(AT_END) },
    },
    'in-view': {
      once: { key: 'once', read: flagOf },
      root: { key: 'root', read: elementOf },
      margin: { key: 'margin', read: wordOf },
      amount: { key: 'amount', read: amountOf },
      axis: { key: 'axis', read: choice(motionManifestBase.domains.axis) },
      'play-when-visible': { key: 'playWhenVisible', read: flagOf },
      'at-end': { key: 'atEnd', read: choice(AT_END) },
    },
    pointer: {
      area: { key: 'area', read: areaOf },
      axis: { key: 'axis', read: choice(POINTER_AXES) },
    },
  };
}

/**
 * The options that a built-in trigger takes in HTML, by their suffix, each with the property it fills. Presence, scroll, loop and layout
 * read theirs in their own functions, since their options are not all the same shape.
 */
const OPTION_ROWS: Partial<Record<MarkupTrigger, Record<string, OptionRow>>> =
  /* @__PURE__ */ optionRows();

/**
 * A built-in trigger of the markup that takes a motion: its motion alone, or with the options it gives. Without its attribute it reads
 * nothing, and an option that gives nothing usable is left out.
 */
function motionOf(
  element: Element,
  trigger: MarkupTrigger,
  report: Report,
): unknown {
  const motion = wordOf(element, trigger);
  if (motion === undefined) return undefined;
  const own: Record<string, unknown> = {};
  for (const [option, row] of Object.entries(OPTION_ROWS[trigger] ?? {})) {
    const value = row.read(element, `${trigger}-${option}`, report);
    if (value !== undefined) own[row.key] = value;
  }
  return Object.keys(own).length === 0 ? motion : { motion, ...own };
}

/**
 * The loop of an element: its motion, with `paused` (a live flag, WCAG 2.2.2) or `essential` (its reason). `paused` wins when both are
 * given, and the other is reported. A loop with neither is read as its motion alone: the binder refuses it, and reports it.
 */
function loopOf(element: Element, report: Report): unknown {
  const motion = wordOf(element, 'loop');
  if (motion === undefined) return undefined;
  const paused = flagOf(element, 'loop-paused', report);
  const essential = wordOf(element, 'loop-essential');
  if (paused !== undefined && essential !== undefined)
    report(
      note(
        `${PREFIX}loop-essential is ignored: ${PREFIX}loop-paused is given, and a loop takes one of them.`,
      ),
    );
  if (paused !== undefined) return { motion, paused };
  return essential === undefined ? { motion } : { motion, essential };
}

/**
 * The layout of an element: `true` when `data-motion-layout` is bare or `true`, with its options when it gives any. Options without the
 * attribute give nothing, and `false` gives no layout.
 */
function layoutOf(element: Element, report: Report): unknown {
  if (flagOf(element, 'layout', report) !== true) return undefined;
  const own = compact({
    watch: rawOf(element, 'layout-watch'),
    timing: choiceOf(
      element,
      'layout-timing',
      motionManifestBase.domains.springs,
      report,
    ),
    interrupt: choiceOf(
      element,
      'layout-interrupt',
      motionManifestBase.domains.interrupt,
      report,
    ),
  });
  return Object.keys(own).length === 0 ? true : own;
}

/**
 * The app states of an element (spec §3.3): each `data-motion-state-<name>` gives the motion of the state `<name>`, empty when it gives none,
 * and the words of `data-motion-state` are the names held. Read only where the element carries `data-motion-state` and one state at least.
 */
function statesOf(
  element: Element,
  report: Report,
): { states: Record<string, string | undefined>; state: string[] } | undefined {
  if (!element.hasAttribute(STATE_ATTRIBUTE)) return undefined;
  const states: Record<string, string | undefined> = {};
  for (const { name, value } of Array.from(element.attributes)) {
    if (!name.startsWith(STATE_PREFIX)) continue;
    const state = name.slice(STATE_PREFIX.length);
    if (state === '') report(note(`"${name}" names no state: ignored.`));
    else states[state] = value.trim() || undefined;
  }
  if (Object.keys(states).length === 0) return undefined;
  const state = (element.getAttribute(STATE_ATTRIBUTE) ?? '')
    .split(/\s+/)
    .filter((word) => word !== '');
  return { states, state };
}

/**
 * The cascade of an element (spec §3.10): its step, and its origin when `data-motion-stagger-origin` gives one. The origin reads
 * nothing without the step, as the options of the other targets do.
 */
function staggerOf(element: Element, report: Report): unknown {
  const step = choiceOf(
    element,
    'stagger',
    motionManifestBase.domains.stagger,
    report,
  );
  if (step === undefined) return undefined;
  const origin = choiceOf(
    element,
    'stagger-origin',
    motionManifestBase.domains.origin,
    report,
  );
  return origin === undefined ? step : { step, origin };
}

/** The shared identity of an element: its `data-motion-shared`, a kebab-case key. Any other value is reported, and the element has none. */
function sharedOf(element: Element, report: Report): string | undefined {
  const key = wordOf(element, 'shared');
  if (key === undefined || NAME_PATTERN.test(key)) return key;
  report(
    note(
      `${PREFIX}shared="${key}" is not a kebab-case key: the element has no shared identity.`,
    ),
  );
  return undefined;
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

/** A range written as two offsets, split on the comma; any other range is kept as it is. */
function rangeOf(word: string): string | readonly [string, string] {
  const parts = word.split(',').map((part) => part.trim());
  return parts.length === 2 ? [parts[0], parts[1]] : word;
}

/** The scroll of an element: its motion, and its options when it gives any; undefined without a motion. */
function scrollOf(element: Element, report: Report): Attached['scroll'] {
  const motion = wordOf(element, 'scroll');
  if (motion === undefined) return undefined;
  const range = wordOf(element, 'scroll-range');
  const axis = wordOf(element, 'scroll-axis');
  const track = wordOf(element, 'scroll-track');
  const container = elementOf(element, 'scroll-container', report);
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

/**
 * Reports each attribute of a built-in trigger or of a target that is not one of its options: it is ignored. An attribute that a defined
 * trigger owns is not one, since a defined name may begin with a built-in one (`focus-ring`): the defined trigger reads its own options.
 */
function reportUnknownOptions(
  element: Element,
  resolve: TriggerLookup,
  report: Report,
): void {
  for (const { name } of Array.from(element.attributes)) {
    if (!name.startsWith(PREFIX)) continue;
    if (ownerOf(name.slice(PREFIX.length), resolve) !== undefined) continue;
    for (const [owner, options] of [
      ...Object.entries(BUILT_IN_OPTIONS),
      ...Object.entries(MARKUP_TARGETS),
    ]) {
      const head = `${PREFIX}${owner}-`;
      if (name.startsWith(head) && !options.includes(name.slice(head.length)))
        notAnOption(name, owner, options, report);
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

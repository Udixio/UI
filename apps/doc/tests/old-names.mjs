// The old motion names of the model's §7.3, one row per name, and the scan that finds them in a text (spec §7.4,
// D4). Each pattern reads the old writing only: the new writing (presence, inView, change, scroll, loop, layout, the
// phase mark, and the presets rise, grow, trace, dip and spin) matches none of them.

/** One row per old name: its id, the pattern that matches it, and the new writing that replaces it. */
export const OLD_NAMES = [
  {
    id: 'verb',
    pattern: /(?<![\w-])verb:\s*['"\x60]/,
    replacedBy:
      'no verb: the trigger that plays the motion (presence, inView, change, scroll, loop or layout)',
  },
  {
    id: 'verb-word',
    pattern: /\b[Vv]erbs?\b(?!\s*:\s*['"`])/,
    replacedBy:
      'no verb in the prose: say the trigger that plays the motion (presence, inView, change, scroll, loop or layout)',
  },
  {
    id: 'name-prop',
    pattern: /<Motion\b[^>]*?\sname=/,
    replacedBy:
      'presence="x": the trigger that plays the motion, with no name prop',
  },
  {
    id: 'udx-motion',
    pattern: /\[?udxMotion\]?=|\budxMotion(?:Settled|Paused|RestoreFocus)\b/,
    replacedBy: 'the trigger attribute, such as [udxPresence]="x"',
  },
  {
    id: 'motion-string',
    pattern: /\bmotion\(\s*(?:['"]|[\w.]+\s*,\s*['"])/,
    replacedBy:
      'attach(el, { presence: "x" }), which binds a name when it is defined',
  },
  {
    id: 'data-motion',
    pattern: /data-motion="|data-motion-paused\b/,
    replacedBy: 'data-motion-presence="x", one attribute per trigger',
  },
  {
    id: 'settled',
    pattern: /\bsettled\b/,
    replacedBy: 'presence: { enterOnAttach: false }',
  },
  {
    id: 'step-prop',
    pattern: /<Motion\b[^>]*?\sstep=/,
    replacedBy: "the element's own stagger (Target, spec §3.10)",
  },
  {
    id: 'spec-field',
    pattern:
      /(?<![\w-])repeat:|\{(?=[^{}]*(?<![\w-])verb:)[^{}]*(?<![\w-])range:|(?<![\w-])exit:\s*'(?:out-of-flow|in-place)'|(?<![\w-])pause:\s*'|source:\s*'time'/,
    replacedBy:
      'the spec of the model §3.1: inView, scroll, loop, change or layout, with their own fields',
  },
  {
    id: 'old-preset',
    pattern:
      /\b(?:reflow|slide|cascade)\b|\bmotion:\s*['"\x60]\s*(?:press|scale|draw|rotate)\b|\bname=[\s{'"\x60]*(?:press|scale|draw|rotate)\b|\b(?:presence|inView|hover|press|focus|change|scroll|pointer|loop|udxPresence|udxInView|udxHover|udxPress|udxFocus|udxChange|udxScroll|udxPointer|udxLoop|data-motion-presence|data-motion-inview|data-motion-hover|data-motion-press|data-motion-focus|data-motion-change|data-motion-scroll|data-motion-pointer|data-motion-loop)\]?(?:=[\s{'"\x60]*|:\s*['"\x60][\s{'"\x60]*)(?:press|scale|draw|rotate)\b|\bmotion-\[[^\]]*\b(?:press|scale|draw|rotate)\b/,
    replacedBy:
      'one of the ten presets of the model §2.5: rise, grow, trace, dip or spin',
  },
  {
    id: 'old-api',
    pattern:
      /\b(?:kindOf|motionWhenDefined|motionsWhenDefined|connectAstroTransitions|amplitudeOf|distanceScaleOf)\b|(?<![.\w])scrollTo\b|\bgetMotions?\(|\bnavigate\(|@udixio\/motion\/(?:engine|continuous)\b/,
    replacedBy:
      'the new entry points: attach, getBinding, attachmentsOf, and the main entry',
  },
  {
    id: 'old-css',
    pattern: /--udx-motion:(?!\s*none\b)|motion-\[/,
    replacedBy:
      'motion-enter-[...] and the other utilities per trigger, and --udx-motion-<trigger>',
  },
  {
    id: 'old-mark',
    pattern: /motion-presence\s*=[\s{'"\x60]*(?:entering|present|exiting)\b/,
    replacedBy: 'data-motion-phase',
  },
];

/** The lines of a text where each row matches: one hit per match, with its id, line and replacement. */
export function scanText(text) {
  const hits = [];
  for (const { id, pattern, replacedBy } of OLD_NAMES) {
    const global = new RegExp(pattern.source, pattern.flags + 'g');
    for (const match of text.matchAll(global)) {
      hits.push({
        id,
        line: text.slice(0, match.index).split('\n').length,
        replacedBy,
      });
    }
  }
  return hits;
}

/** True when a file holds a NUL byte near its start: a binary file, which no ratchet reads. */
export function isBinary(buffer) {
  return buffer.subarray(0, 8000).includes(0);
}

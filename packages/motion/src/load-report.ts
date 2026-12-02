/** A lazy entry the old bindings load on first use. */
export type LazyEntry = 'text' | 'continuous' | 'layout' | 'axis-split';

/** The sentence reported for each entry, which says what its motions do meanwhile. */
const SENTENCES: Record<LazyEntry, string> = {
  text: '[@udixio/motion] The text entry did not load: a split motion plays its element whole, and the next bind tries again after a short wait.',
  continuous:
    '[@udixio/motion] The continuous entry did not load: a scrub or a loop stays in its stylesheet state, and the next bind tries again after a short wait.',
  layout:
    '[@udixio/motion] The layout entry did not load: a layout motion is not followed, and the next bind tries again after a short wait.',
  'axis-split':
    '[@udixio/motion] The axis-split entry did not load: two motions on the two axes of translate or scale cover each other, and the next motion on such an element tries again after a short wait.',
};

/** The entries already reported on this page: each is reported once. */
const reported = new Set<LazyEntry>();

/**
 * Warns, once per entry and page, that a lazy entry did not load, with what its motions do meanwhile. The caller reports in
 * development only; the element is left as it is either way.
 * @param entry - The entry that did not load.
 * @param error - The error of the failed load, written after the message.
 */
export function reportLoadFailure(entry: LazyEntry, error: unknown): void {
  if (reported.has(entry)) return;
  reported.add(entry);
  console.warn(SENTENCES[entry], error);
}

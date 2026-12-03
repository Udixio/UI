// The reading of one option attribute of the markup (spec §3.10): the value of `data-motion-<suffix>`, read as the kind of option it is, or
// undefined when it gives none. A value that cannot be read is reported, and the default applies, so that one bad attribute never stops the
// others. Nothing here knows what a trigger does: the attributes entry gives each option its reader.

/** Receives a message in development: the scanner says each message once, however often its element is read. */
export type Report = (message: string) => void;

/** Reads the value of one option: what its attribute gives, or undefined when it gives nothing that can be used. */
export type OptionReader = (
  element: Element,
  suffix: string,
  report: Report,
) => unknown;

/** The prefix of every trigger attribute. */
export const PREFIX = 'data-motion-';

/** A message for the console, with the package's prefix. */
export const note = (text: string): string => `[@udixio/motion] ${text}`;

/** The words of a list, quoted, for a message. */
export const listOf = (words: readonly string[]): string =>
  words.map((word) => `"${word}"`).join(', ') || 'no option';

/** The trimmed value of `data-motion-<suffix>`, or undefined when the attribute is absent or empty. */
export function wordOf(element: Element, suffix: string): string | undefined {
  return element.getAttribute(`${PREFIX}${suffix}`)?.trim() || undefined;
}

/** The value of `data-motion-<suffix>` as it is written, or undefined when the attribute is absent. */
export function rawOf(element: Element, suffix: string): string | undefined {
  return element.getAttribute(`${PREFIX}${suffix}`) ?? undefined;
}

/**
 * The value of a boolean attribute: the attribute alone is `true`, and anything but `true` or `false` is reported and ignored.
 */
export function flagOf(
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

/** The value of an enumerated attribute: one of `words`, or a report and no value, so that the default applies. */
export function choiceOf<T extends string>(
  element: Element,
  suffix: string,
  words: readonly T[],
  report: Report,
): T | undefined {
  const value = element.getAttribute(`${PREFIX}${suffix}`);
  if (value === null) return undefined;
  const word = value.trim();
  if ((words as readonly string[]).includes(word)) return word as T;
  report(
    note(
      `${PREFIX}${suffix}="${value}" is not one of ${listOf(words)}: the default applies.`,
    ),
  );
  return undefined;
}

/** The reader of an enumerated option: see `choiceOf`. */
export function choice<T extends string>(words: readonly T[]): OptionReader {
  return (element, suffix, report) => choiceOf(element, suffix, words, report);
}

/** The reader of a number from `min` to `max`: any other value is reported, and the default applies. */
export function numberIn(min: number, max: number): OptionReader {
  return (element, suffix, report) => {
    const value = element.getAttribute(`${PREFIX}${suffix}`);
    if (value === null) return undefined;
    const word = value.trim();
    const number = Number(word);
    if (
      word !== '' &&
      Number.isFinite(number) &&
      number >= min &&
      number <= max
    )
      return number;
    report(
      note(
        `${PREFIX}${suffix}="${value}" is not a number from ${min} to ${max}: the default applies.`,
      ),
    );
    return undefined;
  };
}

/**
 * The element that a selector names, looked up in the document of `element`. A selector that matches nothing, or is invalid, matches no
 * element: it is reported, and the default applies.
 */
export function elementOf(
  element: Element,
  suffix: string,
  report: Report,
): Element | undefined {
  const selector = wordOf(element, suffix);
  if (selector === undefined) return undefined;
  let found: Element | null = null;
  try {
    found = element.ownerDocument.querySelector(selector);
  } catch {
    // An invalid selector matches no element, as one that matches nothing does.
  }
  if (found !== null) return found;
  report(
    note(
      `${PREFIX}${suffix}="${selector}" matches no element: the default applies.`,
    ),
  );
  return undefined;
}

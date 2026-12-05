import { expect } from 'vitest';
import { reactExtractor } from '../lint/extract-react';
import type { LintFile } from '../lint/model';
import type { LintRule, RuleContext, Violation } from '../lint/rule';

/** The theme the rule fixtures use: a few of the colours of a Udixio theme, in kebab-case. */
export const THEME_COLOR_KEYS: ReadonlySet<string> = new Set([
  'primary',
  'on-primary',
  'surface',
  'surface-container-low',
  'on-surface',
  'outline-variant',
  'gradient-violet',
]);

export const CONTEXT: RuleContext = {
  themeColorKeys: THEME_COLOR_KEYS,
  uiAdapter: {
    packageName: '@udixio/ui-react',
    actionControls: ['Button', 'IconButton'],
  },
};

/** The model of a React source, read as the lint reads a file. */
export function reactFile(source: string, path = 'fixture.tsx'): LintFile {
  const extraction = reactExtractor.extract(path, source);
  if (extraction.status !== 'ok')
    throw new Error('not extracted: ' + JSON.stringify(extraction));
  return extraction.file;
}

/** What a rule objects to in a React source. */
export function violationsOf(
  rule: LintRule,
  source: string,
  context: RuleContext = CONTEXT,
): readonly Violation[] {
  return rule.check(reactFile(source), context);
}

/** A source with one div that has these classes. */
export const jsx = (className: string): string =>
  'const a = <div className="' + className + '" />;';

/** Asserts a rule objects once to each of the places, in order, each message holding its fragment. */
export function expectViolations(
  rule: LintRule,
  source: string,
  messageFragments: readonly string[],
  context: RuleContext = CONTEXT,
): void {
  const violations = violationsOf(rule, source, context);
  expect(violations.map((violation) => violation.message)).toHaveLength(
    messageFragments.length,
  );
  messageFragments.forEach((fragment, index) => {
    expect(violations[index].message).toContain(fragment);
  });
}

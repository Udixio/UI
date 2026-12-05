import { LineIndex } from './model';

/** The prefix of a rule in a directive: `eslint-disable-next-line udixio/no-side-stripe`. */
export const RULE_PREFIX = 'udixio/';

type DirectiveKind =
  'disable' | 'enable' | 'disable-line' | 'disable-next-line';

interface Directive {
  readonly kind: DirectiveKind;
  readonly line: number;
  /** The rules it names, without their prefix; empty for every rule. */
  readonly rules: readonly string[];
  readonly reason: string | null;
}

/** What silences a finding: the directive's reason, null when it gave none. */
export interface Silencer {
  readonly reason: string | null;
}

// A directive is a comment, written in the syntax of the language around it (`/* */`, `//` or `<!-- -->`), with the
// ESLint directive syntax the projects of the design agent already use: a kind, the rules, then `-- reason`.
const DIRECTIVE =
  /(?:\/\*|\/\/|<!--)\s*eslint-(disable-next-line|disable-line|disable|enable)(?![\w-])([^\n]*?)\s*(?:\*\/|-->|$)/gm;
const REASON_SEPARATOR = /\s+--\s+/;

function parseDirectives(text: string): Directive[] {
  const index = new LineIndex(text);
  return [...text.matchAll(DIRECTIVE)].map((match) => {
    const [rulesText, ...reason] = match[2].split(REASON_SEPARATOR);
    return {
      kind: match[1] as DirectiveKind,
      line: index.positionAt(match.index).line,
      rules: rulesText
        .split(',')
        .map((rule) => rule.trim())
        .filter((rule) => rule !== '')
        .map((rule) =>
          rule.startsWith(RULE_PREFIX) ? rule.slice(RULE_PREFIX.length) : rule,
        ),
      reason: reason.join(' -- ').trim() || null,
    };
  });
}

function covers(directive: Directive, rule: string): boolean {
  return directive.rules.length === 0 || directive.rules.includes(rule);
}

/**
 * What silences the findings of a source: the comments that disable a rule for a line (`eslint-disable-line`), for the
 * next line (`eslint-disable-next-line`) or for a stretch (`eslint-disable` up to `eslint-enable`). Whatever a
 * directive silences stays in the report, as an INFO with its reason.
 */
export class Suppressions {
  private readonly directives: readonly Directive[];

  constructor(text: string) {
    this.directives = parseDirectives(text);
  }

  /** What silences the finding of a rule on a line, or null when nothing does. */
  silencing(rule: string, line: number): Silencer | null {
    let disabled: Directive | null = null;
    for (const directive of this.directives) {
      if (!covers(directive, rule)) continue;
      if (directive.kind === 'disable-line' && directive.line === line)
        return directive;
      if (directive.kind === 'disable-next-line' && directive.line + 1 === line)
        return directive;
      if (directive.line > line) continue;
      if (directive.kind === 'disable') disabled = directive;
      else if (directive.kind === 'enable') disabled = null;
    }
    return disabled;
  }
}

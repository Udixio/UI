import { LineIndex, type SourcePosition } from './model';

/** The prefix of a rule in a directive: `eslint-disable-next-line udixio/no-side-stripe`. */
export const RULE_PREFIX = 'udixio/';

type DirectiveKind =
  'disable' | 'enable' | 'disable-line' | 'disable-next-line' | 'exception';

interface Directive {
  readonly kind: DirectiveKind;
  /** The line the comment starts on, counted from 1. */
  readonly line: number;
  /** The offset just after the comment. */
  readonly end: number;
  /** The rules it names, without their prefix. */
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
// A comment that names one rule and gives its reason: `udixio/no-native-buttons -- a slider thumb`. It silences that rule
// on the element right after it.
const EXCEPTION =
  /(?:\/\*|\/\/|<!--)\s*udixio\/([a-z][a-z0-9-]*)\s+--\s*([^\n]*?)\s*(?:\*\/|-->|$)/gm;
// What may stand between such a comment and the element it excuses: spaces, the braces of a JSX comment, the opening
// angle bracket of the tag.
const BETWEEN_COMMENT_AND_ELEMENT = /^[\s}<]*$/;
const REASON_SEPARATOR = /\s+--\s+/;

function parseDirectives(text: string): Directive[] {
  const index = new LineIndex(text);
  const directives: Directive[] = [...text.matchAll(DIRECTIVE)].map((match) => {
    const [rulesText, ...reason] = match[2].split(REASON_SEPARATOR);
    return {
      kind: match[1] as DirectiveKind,
      line: index.positionAt(match.index).line,
      end: match.index + match[0].length,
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
  for (const match of text.matchAll(EXCEPTION)) {
    const reason = match[2].trim();
    if (reason === '') continue;
    directives.push({
      kind: 'exception',
      line: index.positionAt(match.index).line,
      end: match.index + match[0].length,
      rules: [match[1]],
      reason,
    });
  }
  return directives;
}

/**
 * What silences the findings of a source. Three forms:
 * - `eslint-disable-line` and `eslint-disable-next-line`, for the line they are on or the line after;
 * - `eslint-disable` up to `eslint-enable`, for a stretch;
 * - `udixio/<rule> -- reason`, for the element right after the comment.
 * A directive silences only the rules it names: one that names none silences nothing. Whatever a directive silences
 * stays in the report, as an INFO with its reason: the rules themselves know nothing of comments.
 */
export class Suppressions {
  private readonly directives: readonly Directive[];

  constructor(private readonly text: string) {
    this.directives = parseDirectives(text);
  }

  /** What silences the finding of a rule at a place, or null when nothing does. */
  silencing(rule: string, position: SourcePosition): Silencer | null {
    let disabled: Directive | null = null;
    for (const directive of this.directives) {
      if (directive.kind === 'exception') {
        if (directive.rules[0] === rule && this.excuses(directive, position))
          return directive;
        continue;
      }
      if (!directive.rules.includes(rule)) continue;
      if (directive.kind === 'disable-line' && directive.line === position.line)
        return directive;
      if (
        directive.kind === 'disable-next-line' &&
        directive.line + 1 === position.line
      )
        return directive;
      if (directive.line > position.line) continue;
      if (directive.kind === 'disable') disabled = directive;
      else if (directive.kind === 'enable') disabled = null;
    }
    return disabled;
  }

  private excuses(directive: Directive, position: SourcePosition): boolean {
    return (
      position.offset >= directive.end &&
      BETWEEN_COMMENT_AND_ELEMENT.test(
        this.text.slice(directive.end, position.offset),
      )
    );
  }
}

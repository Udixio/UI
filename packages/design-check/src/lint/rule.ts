import type { FindingLevel } from '../finding';
import type {
  ClassToken,
  LintElement,
  LintFile,
  SourcePosition,
} from './model';

/** A piece of code quoted in a message: wrapped in backticks. */
export function code(text: string): string {
  return '`' + text + '`';
}

/** A UI adapter the project has installed, and the controls it offers in place of the native ones. */
export interface UiAdapter {
  readonly packageName: string;
  readonly actionControls: readonly string[];
}

/** What a rule knows of the project besides the file. */
export interface RuleContext {
  /** The colour names of the project's theme, in kebab-case: empty when the project has no theme (see LintRule.needsTheme). */
  readonly themeColorKeys: ReadonlySet<string>;
  /** The Udixio UI adapter the project has installed, or null: the components are optional. */
  readonly uiAdapter: UiAdapter | null;
}

/** One place a rule objects to, and why. */
export interface Violation {
  readonly position: SourcePosition;
  readonly message: string;
}

/** A rule of the design system, a function over the model of a file: it knows nothing of the framework. */
export interface LintRule {
  /** The stable id: the kind of the findings. */
  readonly name: string;
  /** FAIL breaks the gate; WARN is advice. */
  readonly level: Exclude<FindingLevel, 'INFO'>;
  /** Reads the colour names of the theme: the rule is skipped, with one INFO, when the project has no theme. */
  readonly needsTheme?: boolean;
  check(file: LintFile, context: RuleContext): readonly Violation[];
}

/** A rule that judges each class of the file alone: its message for a class, or null when the class is fine. */
export function classRule(
  name: string,
  level: LintRule['level'],
  judge: (token: ClassToken, context: RuleContext) => string | null,
  options: Pick<LintRule, 'needsTheme'> = {},
): LintRule {
  return {
    name,
    level,
    ...options,
    check(file, context) {
      const violations: Violation[] = [];
      for (const token of file.classTokens) {
        const message = judge(token, context);
        if (message !== null)
          violations.push({ position: token.position, message });
      }
      return violations;
    },
  };
}

/** A rule that judges each element of the file alone: its message for an element, or null when it is fine. */
export function elementRule(
  name: string,
  level: LintRule['level'],
  judge: (element: LintElement, context: RuleContext) => string | null,
): LintRule {
  return {
    name,
    level,
    check(file, context) {
      const violations: Violation[] = [];
      for (const element of file.elements) {
        const message = judge(element, context);
        if (message !== null)
          violations.push({ position: element.position, message });
      }
      return violations;
    },
  };
}

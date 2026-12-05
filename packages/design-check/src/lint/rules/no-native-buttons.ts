import { exceptionReason } from '../exception-comment';
import { code, type LintRule, type Violation } from '../rule';

function controlsText(controls: readonly string[]): string {
  return controls.map(code).join(' or ');
}

/**
 * Prefers the action components of the installed Udixio UI adapter over a native `<button>`, with documented
 * specialised exceptions. The components are optional: a project without an adapter is not asked to use one.
 */
export const noNativeButtons: LintRule = {
  name: 'no-native-buttons',
  level: 'WARN',
  check(file, { uiAdapter }) {
    if (uiAdapter === null) return [];
    const violations: Violation[] = [];
    for (const element of file.elements) {
      if (element.name !== 'button') continue;
      if (exceptionReason(element.precedingText, 'no-native-buttons') !== null)
        continue;
      violations.push({
        position: element.position,
        message: `Consider using ${controlsText(uiAdapter.actionControls)} from ${code(uiAdapter.packageName)} instead of a native ${code('<button>')}.`,
      });
    }
    return violations;
  },
};

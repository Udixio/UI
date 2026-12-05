import { describe, expect, it } from 'vitest';
import { createFinding, formatFinding } from './finding';

describe('createFinding', () => {
  it('puts the place and the detail in the message', () => {
    expect(
      createFinding(
        'WARN',
        'tab-height-jump',
        'section 2',
        'height changes by 60px',
      ),
    ).toEqual({
      level: 'WARN',
      kind: 'tab-height-jump',
      message: 'section 2: height changes by 60px',
    });
  });
});

describe('formatFinding', () => {
  it('prints the level, the kind and the message on one line', () => {
    const finding = createFinding(
      'FAIL',
      'overflow-x',
      'desktop',
      'scrolls 12px sideways',
    );
    expect(formatFinding(finding)).toBe(
      'FAIL overflow-x desktop: scrolls 12px sideways',
    );
  });

  it('prints INFO lines the same way', () => {
    const finding = createFinding(
      'INFO',
      'lint-unsupported',
      'project',
      'no lint rules for Svelte yet',
    );
    expect(formatFinding(finding)).toBe(
      'INFO lint-unsupported project: no lint rules for Svelte yet',
    );
  });
});

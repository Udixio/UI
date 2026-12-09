// The summary the check gate prints: what it keeps of each stage's findings, what the accept list took, and how it fits
// its budget. The gate itself is tested in check.test.ts.
import { describe, expect, it } from 'vitest';
import { acceptHintLine, applyAccepted } from './accept';
import { summarize, type StageReport } from './check-summary';
import type { AcceptEntry } from './design-config';
import { createFinding } from './finding';
import { seeLine } from './finding-docs';

const LOG = '.udixio/check.log';
const BASE = 'https://docs.example';
const RESULT =
  '== check failed at stage 1/2: lint (exit 1); widths read: light 390 ==; full output: ' +
  LOG;

function gate(
  stages: readonly StageReport[],
  extra: { budget?: number } = {},
): string[] {
  return summarize({
    stages,
    base: BASE,
    log: LOG,
    result: RESULT,
    budget: extra.budget ?? 6000,
  });
}

const fail = (where: string) =>
  createFinding(
    'FAIL',
    'no-text-style-classes',
    where,
    '`text-lg` sets the size directly',
  );
const warn = (where: string) =>
  createFinding(
    'WARN',
    'no-important-tailwind-classes',
    where,
    '`!p-2` uses the important modifier',
  );
const info = (kind: string, where: string, detail = 'a detail') =>
  createFinding('INFO', kind, where, detail);

describe('summarize: the stages', () => {
  it('prints the WARN and then the FAIL findings of each stage, with the lines that belong to them, and the result last', () => {
    const lines = gate([
      {
        name: 'lint',
        stderr: [],
        findings: [
          info('lint-unsupported', 'angular', '2 files'),
          fail('src/App.tsx:1'),
          warn('src/App.tsx:1'),
        ],
      },
      { name: 'copy', stderr: [], findings: [] },
    ]);
    expect(lines).toEqual([
      'WARN no-important-tailwind-classes src/App.tsx:1: `!p-2` uses the important modifier',
      acceptHintLine('no-important-tailwind-classes'),
      'FAIL no-text-style-classes src/App.tsx:1: `text-lg` sets the size directly',
      seeLine({ level: 'FAIL', kind: 'no-text-style-classes' }, BASE),
      RESULT,
    ]);
  });

  it('prints the stderr of a stage, as the stage printed it, before the result', () => {
    const lines = gate([
      {
        name: 'theme',
        stderr: ['no such project folder: /nope'],
        findings: [],
      },
    ]);
    expect(lines).toEqual(['no such project folder: /nope', RESULT]);
  });
});

describe('summarize: what the accept list and the lint took', () => {
  it('prints one line per accept entry that took a finding, and one for the silenced lint findings, in place of their INFO lines', () => {
    const accept: AcceptEntry[] = [
      { kind: 'wrapped-label', where: 'Ouvrir', reason: 'two lines by design' },
      { kind: 'no-important-tailwind-classes', reason: 'kept on purpose' },
      { kind: 'long-heading', reason: 'never taken here' },
    ];
    const found = applyAccepted(
      [
        createFinding(
          'WARN',
          'wrapped-label',
          '"Ouvrir un compte" (section 1) [390px]',
          'a label wraps',
        ),
        createFinding(
          'WARN',
          'wrapped-label',
          '"Ouvrir" (section 2) [390px]',
          'a label wraps',
        ),
        warn('src/App.tsx:1'),
        info('lint-silenced', 'src/App.tsx:4', 'silenced in source'),
        info('lint-silenced', 'src/App.tsx:9', 'silenced in source'),
        info('lint-silenced', 'src/B.tsx:2', 'silenced in source'),
      ],
      accept,
    );
    const lines = gate([
      {
        name: 'probe every width light',
        stderr: [],
        findings: found,
      },
    ]);
    expect(lines).toContain(
      'accepted wrapped-label at Ouvrir: 2 findings: two lines by design',
    );
    expect(lines).toContain(
      'accepted no-important-tailwind-classes: 1 finding: kept on purpose',
    );
    expect(lines.some((line) => line.includes('never taken here'))).toBe(false);
    expect(lines).toContain('lint-silenced: 3 findings in 2 files');
    expect(lines.some((line) => line.startsWith('INFO'))).toBe(false);
    expect(lines.at(-1)).toBe(RESULT);
  });

  it('counts an accepted finding under the entry it carries, whatever its message says', () => {
    const accept: AcceptEntry[] = [
      { kind: 'wrapped-label', where: 'Ouvrir', reason: 'two lines by design' },
    ];
    const [taken] = applyAccepted(
      [
        createFinding(
          'WARN',
          'wrapped-label',
          '"Ouvrir" (section 2) [390px]',
          'a label wraps',
        ),
      ],
      accept,
    );
    const reworded = { ...taken, message: 'the label now reads as a sentence' };
    const lines = gate([
      {
        name: 'probe every width light',
        stderr: [],
        findings: [reworded],
      },
    ]);
    expect(lines).toContain(
      'accepted wrapped-label at Ouvrir: 1 finding: two lines by design',
    );
  });
});

describe('summarize: the budget', () => {
  it('keeps the FAIL lines before the WARN lines, the result last, and one line that counts what it left out', () => {
    const fails = Array.from({ length: 120 }, (_, index) =>
      fail('src/App.tsx:' + (index + 1)),
    );
    const warns = Array.from({ length: 5 }, (_, index) =>
      warn('src/B.tsx:' + (index + 1)),
    );
    const lines = gate(
      [
        {
          name: 'lint',
          stderr: [],
          findings: [...warns, ...fails],
        },
      ],
      { budget: 3000 },
    );
    expect(lines.join('\n').length).toBeLessThanOrEqual(3000);
    expect(lines.at(-1)).toBe(RESULT);
    expect(lines).toContain(
      'FAIL no-text-style-classes src/App.tsx:1: `text-lg` sets the size directly',
    );
    expect(lines.some((line) => line.startsWith('WARN'))).toBe(false);
    expect(lines.at(-2)).toMatch(
      /^\.\.\. \d+ FAIL and 5 WARN findings left out of this summary: all are in \.udixio\/check\.log$/,
    );
  });

  it('keeps every line when everything fits, with no count line', () => {
    const lines = gate([
      {
        name: 'lint',
        stderr: [],
        findings: [warn('src/B.tsx:1')],
      },
    ]);
    expect(lines.some((line) => line.startsWith('...'))).toBe(false);
    expect(lines.at(-1)).toBe(RESULT);
  });
  it('says that the log could not be written, where the count of what it left out would name it', () => {
    const fails = Array.from({ length: 120 }, (_, index) =>
      fail('src/App.tsx:' + (index + 1)),
    );
    const lines = summarize({
      stages: [{ name: 'lint', stderr: [], findings: fails }],
      base: BASE,
      log: null,
      result: RESULT,
      budget: 3000,
    });
    expect(lines.at(-2)).toMatch(
      /^\.\.\. \d+ FAIL and 0 WARN findings left out of this summary: the log could not be written$/,
    );
  });
});

describe('summarize: the agreement an accept entry carries', () => {
  it('prints the agreement of an entry the user agrees to, after its reason', () => {
    const accept: AcceptEntry[] = [
      {
        kind: 'views-alike',
        reason: 'a list of data cards',
        agreed: 'yes, in the review',
      },
    ];
    const found = applyAccepted(
      [
        createFinding(
          'WARN',
          'views-alike',
          'page',
          '5 of the 5 views are panels of text',
        ),
      ],
      accept,
    );
    expect(
      gate([{ name: 'probe every width light', stderr: [], findings: found }]),
    ).toContain(
      'accepted views-alike: 1 finding: a list of data cards (agreed: yes, in the review)',
    );
  });
});

describe('summarize: the agreement and the reason of an entry, on one line', () => {
  it('keys two entries that differ only by their agreed words apart: one line each', () => {
    const stage = (name: string, agreed: string) => ({
      name,
      stderr: [],
      findings: applyAccepted(
        [
          createFinding(
            'WARN',
            'views-alike',
            'page',
            '5 of the 5 views are panels of text',
          ),
        ],
        [{ kind: 'views-alike', reason: 'a list of data cards', agreed }],
      ),
    });
    const text = gate([
      stage('probe every width light', 'yes, in the review'),
      stage('look', 'yes, on the call'),
    ]);
    expect(text).toContain(
      'accepted views-alike: 1 finding: a list of data cards (agreed: yes, in the review)',
    );
    expect(text).toContain(
      'accepted views-alike: 1 finding: a list of data cards (agreed: yes, on the call)',
    );
  });

  it('prints a reason and agreed words that hold line breaks on one line', () => {
    const found = applyAccepted(
      [
        createFinding(
          'WARN',
          'views-alike',
          'page',
          '5 of the 5 views are panels of text',
        ),
      ],
      [
        {
          kind: 'views-alike',
          reason: 'a list of data\n  cards',
          agreed: 'yes,\nin the review',
        },
      ],
    );
    const text = gate([
      { name: 'probe every width light', stderr: [], findings: found },
    ]);
    expect(text).toContain(
      'accepted views-alike: 1 finding: a list of data cards (agreed: yes, in the review)',
    );
    expect(
      text.filter((line) => line.startsWith('accepted views-alike')),
    ).toHaveLength(1);
  });
});

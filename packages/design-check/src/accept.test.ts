import { describe, expect, it } from 'vitest';
import {
  acceptEntryText,
  acceptHintLine,
  acceptingEntryOf,
  applyAccepted,
  ACCEPTED_KIND,
} from './accept';
import { parseDesignConfig, type AcceptEntry } from './design-config';
import { formatFinding, createFinding, type Finding } from './finding';

const lines = (findings: readonly Finding[]): string[] =>
  findings.map(formatFinding);

const warn = (kind: string, where: string, detail = 'detail'): Finding =>
  createFinding('WARN', kind, where, detail);

describe('applyAccepted', () => {
  it('turns a WARN that an entry accepts into an INFO accepted line: its kind, its place and the reason', () => {
    const accept: AcceptEntry[] = [
      { kind: 'overlapping-control', where: 'Pause', reason: 'on the field' },
    ];
    expect(
      lines(
        applyAccepted(
          [
            warn(
              'overlapping-control',
              'button "Pause" (section 1)',
              'covers text "Remboursé"',
            ),
          ],
          accept,
        ),
      ),
    ).toEqual([
      'INFO accepted overlapping-control button "Pause" (section 1): on the field',
    ]);
  });

  it('accepts every place of a kind when the entry names none', () => {
    const accept: AcceptEntry[] = [
      { kind: 'long-heading', reason: 'titles run long' },
    ];
    expect(
      lines(
        applyAccepted(
          [
            warn('long-heading', '"A" (section 1)'),
            warn('long-heading', '"B" (section 2)'),
          ],
          accept,
        ),
      ),
    ).toEqual([
      'INFO accepted long-heading "A" (section 1): titles run long',
      'INFO accepted long-heading "B" (section 2): titles run long',
    ]);
  });

  it('matches the place only: a where that names the detail is not a match', () => {
    const accept: AcceptEntry[] = [
      { kind: 'wrapped-label', where: 'Ouvrir', reason: 'two lines by design' },
    ];
    const findings = [
      warn('wrapped-label', '"Ouvrir un compte" (section 2)', 'a.button wraps'),
      warn('wrapped-label', '"Contacter" (section 2)', 'Ouvrir in the detail'),
    ];
    expect(lines(applyAccepted(findings, accept))).toEqual([
      'INFO accepted wrapped-label "Ouvrir un compte" (section 2): two lines by design',
      'WARN wrapped-label "Contacter" (section 2): Ouvrir in the detail',
    ]);
  });

  it('matches a place with the width a probe labels it with', () => {
    const accept: AcceptEntry[] = [
      { kind: 'text-touching', where: '[390px]', reason: 'a narrow badge' },
    ];
    expect(
      lines(
        applyAccepted(
          [
            warn('text-touching', '"$12" / "/mo" [390px]', 'texts touch'),
            warn('text-touching', '"$12" / "/mo" [1440px]', 'texts touch'),
          ],
          accept,
        ),
      ),
    ).toEqual([
      'INFO accepted text-touching "$12" / "/mo" [390px]: a narrow badge',
      'WARN text-touching "$12" / "/mo" [1440px]: texts touch',
    ]);
  });

  it('never accepts a FAIL, even when an entry names its kind and place', () => {
    const accept: AcceptEntry[] = [{ kind: 'covered-control', reason: 'no' }];
    const fail = createFinding(
      'FAIL',
      'covered-control',
      'a.cta',
      'covered by div',
    );
    expect(applyAccepted([fail], accept)).toEqual([fail]);
  });

  it('leaves the other findings as they are, and keeps what a finding carries besides its level, kind and message', () => {
    const accept: AcceptEntry[] = [
      { kind: 'theme-error-like', reason: 'the brand red' },
    ];
    const other = createFinding('INFO', 'theme-palette', 'brand', 'harmonised');
    const sized = { ...warn('theme-error-like', 'brand.red'), width: 390 };
    const [kept, accepted] = applyAccepted([other, sized], accept);
    expect(kept).toBe(other);
    expect(accepted).toEqual({
      level: 'INFO',
      kind: ACCEPTED_KIND,
      message: 'theme-error-like brand.red: the brand red',
      width: 390,
      accepting: accept[0],
    });
  });

  it('accepts with the first entry that matches, and keeps the findings no entry matches', () => {
    const accept: AcceptEntry[] = [
      { kind: 'overlapping-control', where: 'Pause', reason: 'the field' },
      { kind: 'overlapping-control', reason: 'any other' },
    ];
    expect(
      lines(
        applyAccepted(
          [
            warn('overlapping-control', 'button "Pause"'),
            warn('overlapping-control', 'button "Menu"'),
          ],
          accept,
        ),
      ),
    ).toEqual([
      'INFO accepted overlapping-control button "Pause": the field',
      'INFO accepted overlapping-control button "Menu": any other',
    ]);
    expect(lines(applyAccepted([warn('wrapped-label', 'x')], accept))).toEqual([
      'WARN wrapped-label x: detail',
    ]);
  });
});

describe('acceptHintLine', () => {
  it('prints the accept entry to add for a kind, with a placeholder for its reason', () => {
    expect(acceptHintLine('wrapped-label')).toBe(
      'accept: add { "kind": "wrapped-label", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    );
  });

  it('prints an entry that the config reader takes once its reason is written', () => {
    const entry = JSON.parse(
      acceptEntryText('wrapped-label').replace(
        '<reason>',
        'two lines by design',
      ),
    );
    expect(parseDesignConfig({ accept: [entry] }).accept).toEqual([
      { kind: 'wrapped-label', reason: 'two lines by design' },
    ]);
  });
});

describe('acceptingEntryOf', () => {
  it('gives the entry that took an accepted finding, which applyAccepted keeps on it, even when the place quotes a colon', () => {
    const accept: AcceptEntry[] = [
      { kind: 'wrapped-label', where: 'Ouvrir', reason: 'two lines by design' },
      { kind: 'wrapped-label', reason: 'any other label' },
    ];
    const judged = applyAccepted(
      [
        warn(
          'wrapped-label',
          '"Ouvrir un compte" (section 1) [390px]',
          'a label wraps',
        ),
        warn('wrapped-label', '"Note: draft" (section 2)', 'a label wraps'),
        warn('wrapped-label', '"Ouvrir" (section 3)', 'a label wraps'),
      ],
      accept,
    );
    expect(acceptingEntryOf(judged[0])).toBe(accept[0]);
    expect(acceptingEntryOf(judged[1])).toBe(accept[1]);
    expect(acceptingEntryOf(judged[2])).toBe(accept[0]);
  });

  it('gives no entry to a finding that was not accepted', () => {
    expect(
      acceptingEntryOf(warn('wrapped-label', 'place', 'detail')),
    ).toBeUndefined();
  });
});

describe('the kinds only the user accepts: views-alike and first-screen-view-small', () => {
  it('asks in the entry for what the user said, as "agreed", after the reason', () => {
    expect(acceptEntryText('views-alike')).toBe(
      '{ "kind": "views-alike", "reason": "<reason>", "agreed": "<what the user said, and when>" }',
    );
  });

  it('says in the hint line that only the user accepts the finding, after the page is shown to them', () => {
    expect(acceptHintLine('first-screen-view-small')).toBe(
      'accept: only the user accepts this one: show them the page, then add { "kind": "first-screen-view-small", "reason": "<reason>", "agreed": "<what the user said, and when>" } to the "accept" list of .udixio/design.json',
    );
  });

  it('prints the agreement in brackets after the reason, for an entry of any kind, and nothing for an entry without one', () => {
    const agreed: AcceptEntry[] = [
      {
        kind: 'views-alike',
        reason: 'a list of data cards',
        agreed: 'yes, in the review',
      },
      {
        kind: 'long-heading',
        reason: 'titles run long',
        agreed: 'yes, on the call',
      },
    ];
    expect(
      lines(
        applyAccepted(
          [
            warn('views-alike', 'page', '5 of the 5 views'),
            warn('long-heading', '"A" (section 1)'),
          ],
          agreed,
        ),
      ),
    ).toEqual([
      'INFO accepted views-alike page: a list of data cards (agreed: yes, in the review)',
      'INFO accepted long-heading "A" (section 1): titles run long (agreed: yes, on the call)',
    ]);
    expect(
      lines(
        applyAccepted(
          [warn('long-heading', '"A" (section 1)')],
          [{ kind: 'long-heading', reason: 'titles run long' }],
        ),
      ),
    ).toEqual(['INFO accepted long-heading "A" (section 1): titles run long']);
  });
});

// copycheck: the analysis on texts.
import { describe, expect, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  analyze,
  claimFindings,
  formatReport,
  judgeRemarks,
  metaCopy,
  repeatedClaims,
  weakHeadings,
  words,
  type PageSection,
} from './copycheck';
import { createFinding, formatFinding } from './finding';

const section = (
  name: string,
  text: string,
  extra: Partial<PageSection> = {},
): PageSection => ({
  name,
  tag: 'section',
  text,
  headings: [],
  ...extra,
});

it('words folds case, apostrophes and punctuation', () => {
  assert.deepEqual(words("L’équipe Pavexa, c'est vous !"), [
    'l',
    'équipe',
    'pavexa',
    'c',
    'est',
    'vous',
  ]);
});

it('a claim said in two sections is reported with both sections', () => {
  const pairs = repeatedClaims([
    section('hero', 'Tout votre argent au même endroit, enfin.'),
    section(
      'plans',
      'Nos offres. Tout votre argent au même endroit pour les équipes.',
    ),
  ]);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].a.section, 'hero');
  assert.equal(pairs[0].b.section, 'plans');
  assert.ok(pairs[0].overlap >= 0.5);
});

it('different claims, a repetition inside one section, and short labels are not reported', () => {
  assert.deepEqual(
    repeatedClaims([
      section(
        'hero',
        'Encaissez partout, suivez tout. Encaissez partout, suivez tout.',
      ),
      section(
        'plans',
        'Des tarifs lisibles pour chaque équipe. Ouvrir un compte',
      ),
      section('close', 'Ouvrir un compte'),
    ]),
    [],
  );
});

it('the header and the footer are not compared, and skipped text is not a claim', () => {
  const claim = 'Contactez notre équipe commerciale dès aujourd’hui';
  assert.deepEqual(
    repeatedClaims([
      { ...section('top', claim), tag: 'header' },
      section('hero', claim),
      { ...section('bottom', claim), tag: 'footer' },
    ]),
    [],
  );
  assert.deepEqual(
    repeatedClaims([
      section('a', claim, { skip: [claim] }),
      section('b', claim, { skip: [claim] }),
    ]),
    [],
  );
});

it('the words and pairs that headings share are counted once per heading', () => {
  const { headingWords } = analyze([
    section('a', '', {
      headings: [
        'Vos paiements au même endroit',
        'Votre argent au même endroit',
      ],
    }),
    section('b', '', {
      headings: ['Vos factures au même endroit', 'Un seul tableau'],
    }),
  ]);
  assert.deepEqual(
    headingWords.pairs.find((entry) => entry.text === 'même endroit'),
    {
      text: 'même endroit',
      count: 3,
    },
  );
  assert.equal(
    headingWords.words.find((entry) => entry.text === 'endroit')?.count,
    3,
  );
  // A function word is not a content word.
  assert.equal(
    headingWords.words.find((entry) => entry.text === 'vos'),
    undefined,
  );
});

it('a short, generic or question heading is weak; a statement is not', () => {
  const weak = weakHeadings([
    { section: 's', text: 'Nos services' },
    { section: 's', text: 'Facturation' },
    { section: 's', text: 'Peut-on vous confier notre argent ?' },
    { section: 's', text: 'Vos virements arrivent le jour même' },
    { section: 's', text: '3 000 clients' },
  ]);
  assert.deepEqual(
    weak.map((heading) => [heading.text, heading.reason.split(' ')[0]]),
    [
      ['Nos services', 'generic'],
      ['Facturation', 'very'],
      ['Peut-on vous confier notre argent ?', 'a'],
    ],
  );
});

it('a heading or a list item that describes the mock-up is meta copy, a benefit is not', () => {
  const found = metaCopy([
    section('hero', '', {
      blocks: [
        { kind: 'heading', text: 'Exemple de tableau de bord' },
        { kind: 'heading', text: 'Ce que montre la maquette' },
        { kind: 'item', text: 'Voir ci-contre vos paiements du jour' },
        { kind: 'item', text: 'La maquette ci-dessus illustre le suivi' },
        { kind: 'item', text: 'Une démonstration de 10 minutes' },
        { kind: 'item', text: 'This mock-up shows a payment' },
        { kind: 'heading', text: 'Encaissez partout, suivez tout' },
        { kind: 'item', text: 'Des virements par exemple le jour même' },
        { kind: 'item', text: 'Un compte démontré en dix minutes' },
      ],
    }),
  ]);
  assert.deepEqual(
    found.map((entry) => [entry.text, entry.word]),
    [
      ['Exemple de tableau de bord', 'exemple'],
      ['Ce que montre la maquette', 'ce que montre'],
      ['Voir ci-contre vos paiements du jour', 'ci-contre'],
      ['La maquette ci-dessus illustre le suivi', 'ci-dessus'],
      ['Une démonstration de 10 minutes', 'démonstration'],
      ['This mock-up shows a payment', 'mock-up'],
    ],
  );
  assert.deepEqual(
    analyze([section('s', '', { blocks: [], headings: [] })]).metaCopy,
    [],
  );
});
describe('judgeRemarks', () => {
  const sections: PageSection[] = [
    {
      name: 'hero',
      tag: 'section',
      text: 'Gagnez du temps sur chaque dossier.',
      headings: ['Nos services', 'Gagnez du temps sur chaque dossier'],
      blocks: [{ kind: 'heading', text: 'Exemple de tableau de bord' }],
    },
  ];

  it('keeps every remark when no entry accepts one', () => {
    const result = analyze(sections);
    const judged = judgeRemarks(result, []);
    expect(judged.result).toEqual(result);
    expect(judged.accepted).toEqual([]);
    expect(judged.findings.map((finding) => finding.kind)).toEqual([
      'weak-heading',
      'meta-copy',
    ]);
  });

  it('takes a remark that an entry accepts out of the remarks, and lists it as an INFO accepted finding', () => {
    const judged = judgeRemarks(analyze(sections), [
      {
        kind: 'weak-heading',
        where: 'Nos services',
        reason: 'the label of a menu',
      },
      { kind: 'meta-copy', reason: 'the mock-up is the subject of this block' },
    ]);
    expect(judged.result.weakHeadings).toEqual([]);
    expect(judged.result.metaCopy).toEqual([]);
    expect(judged.accepted.map((finding) => formatFinding(finding))).toEqual([
      'INFO accepted weak-heading [hero] "Nos services": the label of a menu',
      'INFO accepted meta-copy [hero] "Exemple de tableau de bord": the mock-up is the subject of this block',
    ]);
  });

  it('keeps a remark that no entry matches: the place must hold the where', () => {
    const judged = judgeRemarks(analyze(sections), [
      { kind: 'weak-heading', where: 'Pricing', reason: 'not this page' },
    ]);
    expect(judged.result.weakHeadings).toHaveLength(1);
    expect(judged.accepted).toEqual([]);
  });
});

describe('claimFindings', () => {
  it('turns each repeated claim into a FAIL finding, for the summary of the gate', () => {
    const [finding] = claimFindings([
      {
        a: { section: 'hero', text: 'Gagnez du temps' },
        b: { section: 'plans', text: 'Gagnez du temps chaque jour' },
        overlap: 0.8,
        shared: 3,
      },
    ]);
    expect(formatFinding(finding)).toBe(
      'FAIL repeated-claim [hero] "Gagnez du temps": repeats [plans] "Gagnez du temps chaque jour" (80% overlap)',
    );
  });
});

describe('formatReport: the least severe first, the repeated claims last', () => {
  it('prints the accepted lines, then the weak headings, then the meta copy, then the repeated claims', () => {
    const lines = formatReport(
      [],
      {
        ...analyze([]),
        claims: [
          {
            a: { section: 'hero', text: 'Gagnez du temps' },
            b: { section: 'plans', text: 'Gagnez du temps chaque jour' },
            overlap: 0.8,
            shared: 3,
          },
        ],
        weakHeadings: [
          { section: 'plans', text: 'Nos services', reason: 'generic' },
        ],
        metaCopy: [
          {
            section: 'hero',
            kind: 'heading' as const,
            text: 'Exemple de tableau de bord',
            word: 'exemple',
          },
        ],
      },
      [createFinding('INFO', 'accepted', '[hero] "Intro"', 'the lead')],
    );
    const at = (prefix: string) =>
      lines.findIndex((line) => line.startsWith(prefix));
    expect(at('INFO accepted')).toBeGreaterThan(-1);
    expect(at('INFO accepted')).toBeLessThan(at('(b) headings that are not'));
    expect(at('(b) headings that are not')).toBeLessThan(
      at('(c) WARN meta copy'),
    );
    expect(at('(c) WARN meta copy')).toBeLessThan(at('(d) repeated claims: 1'));
    expect(lines.at(-1)).toMatch(/Gagnez du temps chaque jour/);
  });
});

describe('formatReport: the accept entry of each kind of remark', () => {
  const hint = (kind: string): string =>
    'accept: add { "kind": "' +
    kind +
    '", "reason": "<reason>" } to the "accept" list of .udixio/design.json';
  const weak = { section: 'plans', text: 'Nos services', reason: 'generic' };
  const meta = {
    section: 'hero',
    kind: 'heading' as const,
    text: 'Exemple de tableau de bord',
    word: 'exemple',
  };

  it('follows the remarks of each kind it prints with its entry, once', () => {
    const lines = formatReport([], {
      ...analyze([]),
      weakHeadings: [weak],
      metaCopy: [meta],
    });
    const weakLine = lines.indexOf('  [plans] "Nos services": generic');
    assert.notEqual(weakLine, -1);
    assert.equal(lines[weakLine + 1], hint('weak-heading'));
    assert.equal(lines.filter((line) => line === hint('meta-copy')).length, 1);
    assert.equal(
      lines.filter((line) => line === hint('weak-heading')).length,
      1,
    );
  });

  it('prints no entry for a kind that has no remark', () => {
    const lines = formatReport([], analyze([]));
    assert.equal(
      lines.filter((line) => line.startsWith('accept: add')).length,
      0,
    );
  });
});

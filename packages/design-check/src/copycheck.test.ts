// copycheck: the analysis on texts.
import { describe, expect, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  analyze,
  claimFindings,
  formatReport,
  judgeRemarks,
  metaCopy,
  figures,
  repeatedClaims,
  repeatedFigures,
  repeatedInSection,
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

it('different claims and short labels are not reported', () => {
  assert.deepEqual(
    repeatedClaims([
      section('hero', 'Encaissez partout, suivez tout.'),
      section(
        'plans',
        'Des tarifs lisibles pour chaque équipe. Ouvrir un compte',
      ),
      section('close', 'Ouvrir un compte'),
    ]),
    [],
  );
});

it('a heading inside a short link is not compared across sections, as before: a link card gives no repeated claim', () => {
  const title = 'Encaissez partout, suivez tout';
  assert.deepEqual(
    repeatedClaims([
      section('card', title + '\nUn compte', {
        headings: [title],
        skip: [title],
      }),
      section('plans', title + '\nDes tarifs lisibles pour chaque équipe.', {
        headings: [title],
      }),
    ]),
    [],
  );
});

it('a heading inside a short link is kept within its section: a paragraph that restates it is reported', () => {
  const title = 'Encaissez partout, suivez tout';
  const found = repeatedInSection([
    section('card', title + '\nEncaissez partout, suivez tout le temps', {
      headings: [title],
      skip: [title],
    }),
  ]);
  assert.deepEqual(
    found.map((restated) => [restated.heading, restated.other]),
    [[title, 'Encaissez partout, suivez tout le temps']],
  );
});

it('a two-line heading is a heading line by line: a paragraph that restates its lines is reported', () => {
  const line1 = 'Un établissement de paiement agréé,';
  const line2 = "disponible toute l'année.";
  const paragraph =
    "Un établissement de paiement agréé, disponible toute l'année, pour chaque virement.";
  const found = repeatedInSection([
    section('hero', [line1, line2, paragraph].join('\n'), {
      headings: [line1 + '\n' + line2],
    }),
  ]);
  assert.deepEqual(
    found.map((restated) => [restated.heading, restated.other]),
    [
      [line1, paragraph],
      [line2, paragraph],
    ],
  );
});

it('a heading restated by a paragraph of its section is a WARN of its own, not a repeated claim', () => {
  const heading = 'Tout votre argent au même endroit, enfin.';
  const paragraph = 'Tout votre argent au même endroit pour les équipes.';
  const sections = [
    section('hero', heading + '\n' + paragraph, { headings: [heading] }),
  ];
  assert.deepEqual(repeatedClaims(sections), []);
  assert.deepEqual(repeatedInSection(sections), [
    { section: 'hero', heading, other: paragraph, overlap: 0.8, shared: 4 },
  ]);
});

it('parallel items, tab-joined rows and a status repeated on three rows of one section give nothing', () => {
  const sections = [
    section(
      'plans',
      [
        'Inclut 5 utilisateurs et support par email',
        'Inclut 20 utilisateurs et support par email',
        'Virement reçu de Pavexa SAS le 3 mars',
        'Virement reçu de Dupont SAS le 3 mars',
        'Pavexa SAS\t3 mars\t120 €',
        'Dupont SAS\t3 mars\t120 €',
        'Prévu le 8 déc.',
        'Prévu le 8 déc.',
        'Prévu le 8 déc.',
      ].join('\n'),
    ),
  ];
  assert.deepEqual(repeatedClaims(sections), []);
  assert.deepEqual(repeatedInSection(sections), []);
});

it('a heading restated by a row title, and a row title restated by its text, are reported', () => {
  const heading =
    "Un établissement de paiement agréé, disponible toute l'année.";
  const title = 'Établissement de paiement agréé';
  const row = "Pavexa détient l'agrément d'établissement de paiement.";
  const byTitle = repeatedInSection([
    section('hero', heading + '\n' + title, { headings: [heading, title] }),
  ]);
  assert.deepEqual(
    byTitle.map(({ heading, other }) => [heading, other]),
    [[heading, title]],
  );
  const byText = repeatedInSection([
    section('plans', title + '\n' + row, { headings: [title] }),
  ]);
  assert.deepEqual(
    byText.map(({ heading, other }) => [heading, other]),
    [[title, row]],
  );
  const textFirst = repeatedInSection([
    section('plans', row + '\n' + title, { headings: [title] }),
  ]);
  assert.deepEqual(
    textFirst.map(({ heading, other }) => [heading, other]),
    [[title, row]],
  );
});

it('a heading repeated word for word as a paragraph is reported', () => {
  const heading = 'Vos virements arrivent le jour même';
  assert.equal(
    repeatedInSection([
      section('hero', heading + '\n' + heading, { headings: [heading] }),
    ]).length,
    1,
  );
});

it('an identical segment in two sections is still a repeated claim', () => {
  const pairs = repeatedClaims([
    section('hero', 'Prévu le 8 déc.'),
    section('plans', 'Prévu le 8 déc.'),
  ]);
  assert.equal(pairs.length, 1);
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
        repeatedFigures: [
          { section: 'hero', figure: '99,98 %', heading: 'Disponible 99,98 %' },
        ],
        repeatedInSection: [
          {
            section: 'plans',
            heading: 'Gagnez du temps',
            other: 'Gagnez du temps chaque jour',
            overlap: 0.8,
            shared: 3,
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
    expect(at('(c) WARN meta copy')).toBeLessThan(
      at('(d) WARN repeated figures'),
    );
    expect(at('(d) WARN repeated figures')).toBeLessThan(
      at('(e) WARN repeated in section'),
    );
    expect(at('(e) WARN repeated in section')).toBeLessThan(
      at('(f) repeated claims: 1'),
    );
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

describe('repeatedFigures: a figure of a heading written again in its section', () => {
  const heading =
    "Un établissement de paiement agréé, disponible 99,98 % du temps l'an dernier.";
  const repeats = (title: string, body: string) =>
    repeatedFigures([
      section('hero', title + '\n' + body, { headings: [title] }),
    ]);

  it('is reported with its section, the figure as the heading writes it, and the heading', () => {
    assert.deepEqual(repeats(heading, '99,98 %'), [
      { section: 'hero', figure: '99,98 %', heading },
    ]);
  });

  it('is one figure whatever the thousands separator and the decimal sign', () => {
    assert.equal(
      repeats('Plus de 1 000 clients', 'Plus de 1000 clients.').length,
      1,
    );
    assert.equal(
      repeats('Plus de 1\u{202f}000 clients', 'Plus de 1 000 clients.').length,
      1,
    );
    assert.equal(
      repeats('Disponible à 99,98 %', 'Disponible à 99.98 %').length,
      1,
    );
  });

  it('is reported once, however often the text writes it', () => {
    assert.equal(
      repeats(
        'Plus de 1 000 clients',
        '1 000 clients, 1 000 comptes, 1 000 virements',
      ).length,
      1,
    );
  });

  it('is not reported when the text gives it once, or when the headings alone hold it', () => {
    assert.deepEqual(
      repeats('Plus de 1 000 clients', 'Un compte ouvert en dix minutes.'),
      [],
    );
    assert.deepEqual(
      repeatedFigures([
        section('hero', 'Plus de 1 000 clients\nPlus de 1 000 comptes', {
          headings: ['Plus de 1 000 clients', 'Plus de 1 000 comptes'],
        }),
      ]),
      [],
    );
  });

  it('a figure with a unit sign and one without are two figures, and so are two units', () => {
    assert.deepEqual(repeats('Frais de 5 %', 'Frais de 5 €'), []);
    assert.deepEqual(repeats('Un taux de 99,98 %', 'soit 99,98'), []);
    assert.equal(repeats('Frais de 5 %', 'Soit 5 %').length, 1);
  });

  it('a unit sign may be followed by a slash or a colon, which the figure ends before', () => {
    for (const [heading, body] of [
      ['À partir de 49 €/mois', 'Soit 49 € par mois'],
      ['0,25 €/transaction', 'Soit 0,25 € par transaction'],
      ['12 000 €/an', 'Soit 12 000 € par an'],
      ['20 %/an', 'Soit 20 % par an'],
      ['99,98 %: record', 'Soit 99,98 % de disponibilité'],
    ]) {
      assert.equal(repeats(heading, body).length, 1, heading);
    }
    assert.deepEqual(
      figures('À partir de 49 €/mois').map((figure) => figure.key),
      ['49€'],
    );
    assert.deepEqual(
      figures('0,25 €/transaction').map((figure) => figure.key),
      ['0.25€'],
    );
    assert.deepEqual(
      figures('12 000 €/an').map((figure) => figure.key),
      ['12000€'],
    );
    assert.deepEqual(
      figures('20 %/an').map((figure) => figure.key),
      ['20%'],
    );
    assert.deepEqual(
      figures('99,98 %: record').map((figure) => figure.key),
      ['99.98%'],
    );
  });

  it('a space-grouped number takes a point decimal', () => {
    assert.deepEqual(
      figures('Soit 1 240.00 € par an').map((figure) => figure.key),
      ['1240.00€'],
    );
    assert.deepEqual(
      figures('1 000.5').map((figure) => figure.key),
      ['1000.5'],
    );
  });

  it('times, dates, versions and references are no figure, so their repeat is not reported', () => {
    for (const token of [
      '14:00',
      '12/03/2026',
      '24/7',
      '2.0.1',
      '192.168.1.1',
      '1,234,567',
    ]) {
      assert.deepEqual(repeats('Disponible ' + token, token), [], token);
    }
  });

  it('a heading inside a call to action is still a heading: its figure counts on both sides', () => {
    const heading = '99,98 % de disponibilité';
    assert.deepEqual(
      repeatedFigures([
        section('hero', heading + '\nSoit 99,98 % l’an dernier.', {
          headings: [heading],
          skip: [heading],
        }),
      ]),
      [{ section: 'hero', figure: '99,98 %', heading }],
    );
  });

  it('does not take a single digit, a reference or a figure inside a word', () => {
    assert.deepEqual(
      repeats('Vos 2 comptes', 'Vos 2 comptes, ouverts en dix minutes.'),
      [],
    );
    assert.deepEqual(
      repeats('Dossier F-2026-1182', 'Dossier F-2026-1182 traité'),
      [],
    );
  });

  it('is not reported across two sections, nor for a button or a header', () => {
    assert.deepEqual(
      repeatedFigures([
        section('hero', heading, { headings: [heading] }),
        section('plans', 'Disponible à 99,98 %'),
      ]),
      [],
    );
    assert.deepEqual(
      repeatedFigures([
        section('hero', 'Disponible 99,98 %\nVoir 99,98 %', {
          headings: ['Disponible 99,98 %'],
          skip: ['Voir 99,98 %'],
        }),
      ]),
      [],
    );
    assert.deepEqual(
      repeatedFigures([
        {
          ...section('top', 'Disponible 99,98 %\n99,98 %', {
            headings: ['Disponible 99,98 %'],
          }),
          tag: 'header',
        },
      ]),
      [],
    );
  });
});

describe('judgeRemarks: a repeated figure', () => {
  const figured: PageSection[] = [
    section('hero', 'Disponible 99,98 %\n99,98 %', {
      headings: ['Disponible 99,98 %'],
    }),
  ];

  it('is a WARN finding of the kind repeated-figure, and an accept entry takes it out of the remarks', () => {
    const judged = judgeRemarks(analyze(figured), []);
    expect(judged.findings.map((finding) => formatFinding(finding))).toEqual([
      'WARN repeated-figure [hero] "99,98 %": in the heading "Disponible 99,98 %" and again in the section: give it once, where it proves most',
    ]);
    const accepted = judgeRemarks(analyze(figured), [
      {
        kind: 'repeated-figure',
        where: '[hero] "99,98 %"',
        reason: 'the rate is the subject of the page',
      },
    ]);
    expect(accepted.result.repeatedFigures).toEqual([]);
    expect(accepted.accepted.map((finding) => formatFinding(finding))).toEqual([
      'INFO accepted repeated-figure [hero] "99,98 %": the rate is the subject of the page',
    ]);
  });
});

describe('judgeRemarks: a repeated segment in its section', () => {
  const heading =
    "Un établissement de paiement agréé, disponible toute l'année.";
  const title = 'Établissement de paiement agréé';
  const sections: PageSection[] = [
    section('hero', heading + '\n' + title, { headings: [heading, title] }),
  ];

  it('is a WARN of the kind repeated-in-section, and an accept entry takes it out of the remarks', () => {
    expect(
      judgeRemarks(analyze(sections), []).findings.map((finding) =>
        formatFinding(finding),
      ),
    ).toEqual([
      'WARN repeated-in-section [hero] "Établissement de paiement agréé": restates the heading "' +
        heading +
        '": the second should add to the heading, not restate it',
    ]);
    const accepted = judgeRemarks(analyze(sections), [
      {
        kind: 'repeated-in-section',
        where: '[hero] "Établissement de paiement agréé"',
        reason: 'the title names the licence',
      },
    ]);
    expect(accepted.result.repeatedInSection).toEqual([]);
    expect(accepted.accepted.map((finding) => formatFinding(finding))).toEqual([
      'INFO accepted repeated-in-section [hero] "Établissement de paiement agréé": the title names the licence',
    ]);
  });
});

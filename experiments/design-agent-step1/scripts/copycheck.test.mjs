// copycheck: the analysis on texts, and the whole command on a run rendered by a dev server and a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createRun } from '../../design-agent-step0/scripts/new-run.mjs';
import {
  analyze,
  metaCopy,
  repeatedClaims,
  weakHeadings,
  words,
} from './copycheck.mjs';
import { ROOT } from './experiment.mjs';
import { BRAND, makeRoot, runOptions } from './test-root.mjs';

const execFileAsync = promisify(execFile);
const COPYCHECK = join(ROOT, 'scripts', 'copycheck.mjs');
const TIMEOUT_MS = 300000;

const section = (name, text, extra = {}) => ({
  name,
  tag: 'section',
  text,
  headings: [],
  ...extra,
});

test('words folds case, apostrophes and punctuation', () => {
  assert.deepEqual(words("L’équipe Pavexa, c'est vous !"), [
    'l',
    'équipe',
    'pavexa',
    'c',
    'est',
    'vous',
  ]);
});

test('a claim said in two sections is reported with both sections', () => {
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

test('different claims, a repetition inside one section, and short labels are not reported', () => {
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

test('the header and the footer are not compared, and skipped text is not a claim', () => {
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

test('the words and pairs that headings share are counted once per heading', () => {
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
    headingWords.words.find((entry) => entry.text === 'endroit').count,
    3,
  );
  // A function word is not a content word.
  assert.equal(
    headingWords.words.find((entry) => entry.text === 'vos'),
    undefined,
  );
});

test('a short, generic or question heading is weak; a statement is not', () => {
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

test('a heading or a list item that describes the mock-up is meta copy, a benefit is not', () => {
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

async function runCopycheck(runDir) {
  try {
    const { stdout } = await execFileAsync(
      process.execPath,
      [COPYCHECK, runDir],
      {
        timeout: TIMEOUT_MS,
      },
    );
    return { code: 0, stdout };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

const app = (body) => `export default function App() {
  return <main>${body}</main>;
}
`;

test(
  'copycheck renders the page, reads its sections and exits 1 on a repeated claim',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = createRun({
      brand: BRAND,
      variant: 'A',
      screen: 'repeat',
      ...runOptions(root),
    });
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      app(`
      <section id="hero"><h1>Encaissez partout, suivez tout au même endroit</h1>
        <p>Tout votre argent au même endroit, dans un seul tableau de bord.</p>
        <a href="#x">Ouvrir un compte</a></section>
      <section id="plans"><h2>Nos services</h2>
        <p>Tout votre argent au même endroit, dans un seul tableau de bord.</p>
        <a href="#x">Ouvrir un compte</a></section>`),
    );
    const { code, stdout } = await runCopycheck(runDir);
    assert.equal(code, 1, stdout);
    assert.match(stdout, /sections: 2 \(hero, plans\)/);
    assert.match(stdout, /\(a\) repeated claims: 1/);
    assert.match(stdout, /\[hero\] "Tout votre argent au même endroit/);
    assert.match(stdout, /\[plans\] "Nos services": generic/);
  },
);

test(
  'copycheck exits 0 when no claim is repeated',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = createRun({
      brand: BRAND,
      variant: 'A',
      screen: 'clean',
      ...runOptions(root),
    });
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      app(`
      <section id="hero"><h1>Vos virements arrivent le jour même</h1><p>Un compte, ouvert en dix minutes.</p></section>
      <section id="plans"><h2>Des tarifs lisibles pour chaque équipe</h2><p>Aucun frais caché sur les paiements.</p></section>`),
    );
    const { code, stdout } = await runCopycheck(runDir);
    assert.equal(code, 0, stdout);
    assert.match(stdout, /\(a\) repeated claims: 0/);
  },
);

test(
  'copycheck reports meta copy in headings and list items, not in small print or a sample note',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = createRun({
      brand: BRAND,
      variant: 'A',
      screen: 'meta',
      ...runOptions(root),
    });
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      app(`
      <section id="hero"><h1>Vos virements arrivent le jour même</h1>
        <h2>Exemple de tableau de bord</h2>
        <ul><li>Suivez vos paiements ci-contre</li><li>Aucun frais caché</li>
          <li style={{ fontSize: '12px' }}>Données d'exemple fictives</li>
          <li data-sample-note="">Exemple : données fictives</li></ul>
        <p data-sample-note="" style={{ fontSize: '12px' }}>Exemple fictif</p></section>`),
    );
    const { code, stdout } = await runCopycheck(runDir);
    assert.equal(code, 0, stdout);
    assert.match(stdout, /\(d\) WARN meta copy.*: 2/);
    assert.match(
      stdout,
      /\[hero\] heading "Exemple de tableau de bord": says "exemple"/,
    );
    assert.match(
      stdout,
      /\[hero\] item "Suivez vos paiements ci-contre": says "ci-contre"/,
    );
    assert.doesNotMatch(stdout, /Données d'exemple/);
    assert.doesNotMatch(stdout, /Exemple : données/);
  },
);

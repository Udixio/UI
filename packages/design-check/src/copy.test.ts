// copy: the command on a rendered page, with the reading of its sections. Ported from the lab's copycheck.test.mjs (the
// analysis of texts has its own tests, in copycheck.test.ts).
import { afterEach, describe, expect, it } from 'vitest';
import { COMMANDS, dispatch } from './dispatch';
import { EXIT_FINDINGS, EXIT_INFRASTRUCTURE, EXIT_OK } from './exit-codes';
import { extractSections, runCopy } from './copy';
import { recordIo } from './test-support/command-io';
import { startTestServer, type TestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 180000;

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

const main = (body: string): string =>
  '<!doctype html><html><body style="margin:0"><main>' +
  body +
  '</main></body></html>';

async function copy(
  html: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  server = await startTestServer({ '/': html });
  project = await makeProject();
  const io = recordIo();
  const code = await runCopy(
    ['--url', server.origin, '--project', project.dir],
    io,
  );
  return { code, stdout: io.out.join('\n'), stderr: io.err.join('\n') };
}

describe('extractSections', () => {
  it(
    'reads the top-level sections of the rendered page: name, text, headings, text to skip and blocks',
    async () => {
      server = await startTestServer({
        '/': main(`
<header><a href="#x">Docs</a></header>
<section id="hero"><h1>Encaissez partout</h1><p>Un compte pour tout.</p><a href="#x">Ouvrir un compte</a></section>
<section><h2>Des tarifs lisibles</h2><ul><li>Aucun frais caché</li></ul></section>`),
      });
      project = await makeProject();
      const sections = await extractSections({
        projectDir: project.dir,
        url: server.origin,
        path: '/',
      });
      expect(sections.map((section) => section.name)).toEqual([
        'header#1',
        'hero',
        'section#2',
      ]);
      const hero = sections[1];
      expect(hero.headings).toEqual(['Encaissez partout']);
      expect(hero.skip).toContain('Ouvrir un compte');
      expect(hero.blocks).toContainEqual({
        kind: 'heading',
        text: 'Encaissez partout',
      });
      expect(sections[2].blocks).toContainEqual({
        kind: 'item',
        text: 'Aucun frais caché',
      });
    },
    TIMEOUT_MS,
  );

  it(
    'takes the children of main for the sections of a page that has none',
    async () => {
      server = await startTestServer({
        '/': main('<div><h1>One</h1></div><div><h2>Two</h2></div>'),
      });
      project = await makeProject();
      const sections = await extractSections({
        projectDir: project.dir,
        url: server.origin,
        path: '/',
      });
      expect(sections.map((section) => section.name)).toEqual([
        'div#1',
        'div#2',
      ]);
    },
    TIMEOUT_MS,
  );
});

describe('copy on a page', () => {
  it(
    'renders the page, reads its sections and exits 1 on a repeated claim',
    async () => {
      const { code, stdout } = await copy(
        main(`
<section id="hero"><h1>Encaissez partout, suivez tout au même endroit</h1>
  <p>Tout votre argent au même endroit, dans un seul tableau de bord.</p>
  <a href="#x">Ouvrir un compte</a></section>
<section id="plans"><h2>Nos services</h2>
  <p>Tout votre argent au même endroit, dans un seul tableau de bord.</p>
  <a href="#x">Ouvrir un compte</a></section>`),
      );
      expect(code, stdout).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(/sections: 2 \(hero, plans\)/);
      expect(stdout).toMatch(/\(f\) repeated claims: 1/);
      expect(stdout).toMatch(/\[hero\] "Tout votre argent au même endroit/);
      expect(stdout).toMatch(/\[plans\] "Nos services": generic/);
    },
    TIMEOUT_MS,
  );

  it(
    'exits 0 when no claim is repeated',
    async () => {
      const { code, stdout } = await copy(
        main(`
<section id="hero"><h1>Vos virements arrivent le jour même</h1><p>Un compte, ouvert en dix minutes.</p></section>
<section id="plans"><h2>Des tarifs lisibles pour chaque équipe</h2><p>Aucun frais caché sur les paiements.</p></section>`),
      );
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(/\(f\) repeated claims: 0/);
    },
    TIMEOUT_MS,
  );

  it(
    'reports a segment that restates a heading of its section as WARN advice: the exit code stays 0',
    async () => {
      const { code, stdout } = await copy(
        main(
          '<section id="hero"><h1>Tout votre argent au même endroit, enfin.</h1><p>Tout votre argent au même endroit pour les équipes.</p></section>',
        ),
      );
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(/\(e\) WARN repeated in section.*: 1/);
      expect(stdout).toMatch(
        /\[hero\] "Tout votre argent au même endroit pour les équipes\.": restates the heading "Tout votre argent au même endroit, enfin\."/,
      );
      expect(stdout).toMatch(/\(f\) repeated claims: 0/);
    },
    TIMEOUT_MS,
  );

  it(
    'reads a heading that a line break splits as a heading, line by line',
    async () => {
      const { code, stdout } = await copy(
        main(
          '<section id="hero"><h2>Un établissement de paiement agréé,<br>disponible toute l\'année.</h2><p>Un établissement de paiement agréé, disponible toute l\'année, pour chaque virement.</p></section>',
        ),
      );
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(/\(e\) WARN repeated in section.*: 2/);
    },
    TIMEOUT_MS,
  );

  it(
    'counts the figure of a heading inside a call to action on both sides',
    async () => {
      const { code, stdout } = await copy(
        main(
          '<section id="hero"><a href="#x"><h3>99,98 % de disponibilité</h3></a><p>Soit 99,98 % l\'an dernier.</p></section>',
        ),
      );
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(/\(d\) WARN repeated figures.*: 1/);
      expect(stdout).toMatch(
        /\[hero\] "99,98 %": in the heading "99,98 % de disponibilité"/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'reports a figure of a heading written again in its section as advice: the exit code stays 0',
    async () => {
      const { code, stdout } = await copy(
        main(
          '<section id="hero"><h1>Disponible à 99,98 % du temps</h1><p>Un établissement agréé, 99,98 % de disponibilité l\'an dernier.</p></section>',
        ),
      );
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(/\(d\) WARN repeated figures.*: 1/);
      expect(stdout).toMatch(
        /\[hero\] "99,98 %": in the heading "Disponible à 99,98 % du temps"/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'reports meta copy in headings and list items, not in small print or a sample note',
    async () => {
      const { code, stdout } = await copy(
        main(`
<section id="hero"><h1>Vos virements arrivent le jour même</h1>
  <h2>Exemple de tableau de bord</h2>
  <ul><li>Suivez vos paiements ci-contre</li><li>Aucun frais caché</li>
    <li style="font-size:12px">Données d'exemple fictives</li>
    <li data-sample-note="">Exemple : données fictives</li></ul>
  <p data-sample-note="" style="font-size:12px">Exemple fictif</p></section>`),
      );
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(/\(c\) WARN meta copy.*: 2/);
      expect(stdout).toMatch(
        /\[hero\] heading "Exemple de tableau de bord": says "exemple"/,
      );
      expect(stdout).toMatch(
        /\[hero\] item "Suivez vos paiements ci-contre": says "ci-contre"/,
      );
      expect(stdout).not.toMatch(/Données d'exemple/);
      expect(stdout).not.toMatch(/Exemple : données/);
    },
    TIMEOUT_MS,
  );

  it(
    'prints the accept entry of each kind of remark it prints, once, after the remarks of that kind',
    async () => {
      const { stdout } = await copy(
        main(
          '<section id="hero"><h1>Vos virements arrivent le jour même</h1><h2>Exemple de tableau de bord</h2></section>' +
            '<section id="plans"><h2>Nos services</h2><p>Un compte, ouvert en dix minutes.</p></section>',
        ),
      );
      const hint = (kind: string): string =>
        'accept: add { "kind": "' +
        kind +
        '", "reason": "<reason>" } to the "accept" list of .udixio/design.json';
      const lines = stdout.split('\n');
      expect(
        lines.filter((line) => line === hint('weak-heading')),
      ).toHaveLength(1);
      expect(lines.filter((line) => line === hint('meta-copy'))).toHaveLength(
        1,
      );
      expect(lines.indexOf(hint('weak-heading'))).toBeGreaterThan(
        lines.findIndex((line) => line.includes('Nos services')),
      );
    },
    TIMEOUT_MS,
  );
});

describe('copy as a command', () => {
  it('exits 3 when there is no server to read the page from', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    const code = await dispatch(['copy', '--project', project.dir], {
      ...io,
      commands: COMMANDS,
    });
    expect(code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.err.join('\n')).toMatch(/copy could not run: .*pass --url/);
  });
});

describe('copy: accepted remarks', () => {
  it(
    'prints a remark the project accepts as an INFO accepted line, and counts it as no remark',
    async () => {
      server = await startTestServer({
        '/': main(
          `<section id="plans"><h2>Nos services</h2><p>Un compte, ouvert en dix minutes.</p></section>`,
        ),
      });
      project = await makeProject({
        '.udixio/design.json': JSON.stringify({
          accept: [
            {
              kind: 'weak-heading',
              where: 'Nos services',
              reason: 'the label of a menu',
            },
          ],
        }),
      });
      const io = recordIo();
      const code = await runCopy(
        ['--url', server.origin, '--project', project.dir],
        io,
      );
      const stdout = io.out.join('\n');
      expect(code, stdout).toBe(EXIT_OK);
      expect(stdout).toMatch(
        /^INFO accepted weak-heading \[plans\] "Nos services": the label of a menu$/m,
      );
      expect(stdout).toMatch(
        /\(b\) headings that are not statements or answers: 0/,
      );
      expect(stdout).not.toMatch(/^\s+\[plans\] "Nos services": generic$/m);
    },
    TIMEOUT_MS,
  );
});

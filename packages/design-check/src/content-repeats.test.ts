import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UsageError } from './args';
import { EXIT_FINDINGS, EXIT_OK } from './exit-codes';
import { runContent } from './content-repeats';

let project: string;
let lines: string[];
const io = { stdout: (l: string) => lines.push(l), stderr: () => undefined };
const page = (name: string, text: string) =>
  writeFile(join(project, 'design/content', name + '.md'), text);
const run = () => runContent(['--project', project], io);

beforeEach(async () => {
  project = await mkdtemp(join(tmpdir(), 'content-'));
  await mkdir(join(project, 'design/content'), { recursive: true });
  lines = [];
});
afterEach(() => rm(project, { recursive: true, force: true }));

const home = `# Accueil
## Sections
### 1. En-tête
« Ouvrir un compte » → /inscription · 99,999 % de disponibilité
### 2. Premier écran
Titre : Encaissez partout, payé en 2 jours.
Action : « Ouvrir un compte » → /inscription
### 3. Fiabilité
Texte : 99,999 % de disponibilité, certifiés PCI DSS.
S'appuie sur : « 99,999 % de disponibilité »
### 4. Pied de page
99,999 %
`;

describe('content', () => {
  it('passes when each figure and line of copy is given once', async () => {
    await page('accueil', home);
    expect(await run()).toBe(EXIT_OK);
    expect(lines).toEqual(['content: 1 pages, nothing repeated']);
  });

  it('reports a figure two sections of a page both give', async () => {
    await page(
      'accueil',
      home.replace(
        '### 4. Pied de page',
        '### 4. Clients\nTexte : payé en 2 jours, même le week-end.\n### 5. Pied de page',
      ),
    );
    expect(await run()).toBe(EXIT_FINDINGS);
    expect(lines[0]).toBe(
      'repeat "2 jours": accueil.md:6 (2. Premier écran), accueil.md:12 (4. Clients)',
    );
  });

  it('reports a line of copy repeated across pages, even with other punctuation', async () => {
    await page(
      'accueil',
      home.replace(
        'Titre : Encaissez',
        'Titre : « Un compte s’ouvre en quelques minutes. » Encaissez',
      ),
    );
    await page(
      'tarifs',
      '### 2. Le prix\nTexte : « un compte s’ouvre en quelques minutes »\n',
    );
    await run();
    expect(lines[0]).toMatch(
      /^repeat "un compte s’ouvre en quelques minutes": accueil\.md:6 .*, tarifs\.md:2 /,
    );
  });

  it('accepts one recall per page that links to where the fact is stated', async () => {
    await page('accueil', home);
    await page(
      'tarifs',
      '### 2. Le prix\nLigne : 99,999 % de disponibilité → /#fiabilite\n### 3. Bas\nRappel : 99,999 % → /#fiabilite\n',
    );
    await run();
    expect(lines[0]).toBe(
      'repeat "99,999 %": accueil.md:9 (3. Fiabilité), tarifs.md:4 (3. Bas)',
    );
  });

  it('refuses a project with no content file', async () => {
    await expect(run()).rejects.toBeInstanceOf(UsageError);
  });
});

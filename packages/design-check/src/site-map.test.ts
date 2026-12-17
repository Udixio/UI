import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UsageError } from './args';
import { EXIT_FINDINGS, EXIT_OK } from './exit-codes';
import { runSiteMap } from './site-map';
import { udixioChanges } from './vite';

let project: string;
let lines: string[];
const io = { stdout: (l: string) => lines.push(l), stderr: () => undefined };
const write = async (path: string, text: string) => {
  await mkdir(join(project, path, '..'), { recursive: true });
  await writeFile(join(project, path), text);
};
const run = (...args: string[]) =>
  runSiteMap([...args, '--project', project], io);

const homeMap = (extra = '') => `# Home (/)
Job: visitors who sell online open an account
Sources: src/pages/Home.tsx

## 1. What Pavexa is
Says: one platform for every payment
Facts: "99,999 % de disponibilité"
Actions: "Voir les tarifs" → /tarifs
${extra}`;

beforeEach(async () => {
  project = await mkdtemp(join(tmpdir(), 'site-map-'));
  lines = [];
  await write('src/pages/Home.tsx', 'export const Home = 1;');
  await write('src/pages/Pricing.tsx', 'export const Pricing = 1;');
  await write('design/site/index.md', '- Home (/)\n- Tarifs (/tarifs)\n');
  await write('design/site/home.md', homeMap());
  await write(
    'design/site/pricing.md',
    '# Tarifs (/tarifs)\nSources: src/pages/Pricing.tsx\nFacts: "1,5 % + 0,25 €"\nActions: "Ouvrir un compte" → /inscription\n',
  );
});
afterEach(() => rm(project, { recursive: true, force: true }));

describe('site-map', () => {
  it('asks to stamp a map whose sources carry no fingerprint', async () => {
    expect(await run()).toBe(EXIT_FINDINGS);
    expect(lines).toContain(
      'unstamped home: src/pages/Home.tsx (run site-map --stamp home)',
    );
  });

  it('passes once every map is stamped and the code is unchanged', async () => {
    await run('--stamp', 'home');
    await run('--stamp', 'pricing');
    await write(
      'design/site/index.md',
      '- Home (/)\n- Tarifs (/tarifs)\n- Inscription (/inscription)\n',
    );
    lines = [];
    expect(await run()).toBe(EXIT_OK);
    expect(lines).toEqual(['site map: 2 pages, all match the code']);
    expect(
      await readFile(join(project, 'design/site/home.md'), 'utf8'),
    ).toMatch(/^Sources: src\/pages\/Home\.tsx#[0-9a-f]{8}$/m);
  });

  it('reports a page edited in the code after its map was written', async () => {
    await run('--stamp', 'home');
    await write('src/pages/Home.tsx', 'export const Home = 2;');
    lines = [];
    await run();
    expect(lines).toContain(
      'stale home: src/pages/Home.tsx changed since the map was written',
    );
  });

  it('reports a page file no map reads', async () => {
    await write('src/pages/Security.tsx', 'export const Security = 1;');
    await run();
    expect(lines).toContain(
      'unmapped src/pages/Security.tsx: no page map reads it',
    );
  });

  it('reports a fact stated in full on two pages', async () => {
    await write(
      'design/site/pricing.md',
      '# Tarifs (/tarifs)\nSources: src/pages/Pricing.tsx\nFacts: "99,999 % de disponibilité"\n',
    );
    await run();
    expect(lines).toContain(
      'repeat "99,999 % de disponibilité": stated in full on home, pricing',
    );
  });

  it('reports an action leading to a page the index does not list', async () => {
    await run();
    expect(lines).toContain(
      'dead-link pricing: /inscription is not a page of the index',
    );
    expect(lines.some((l) => l.startsWith('dead-link home'))).toBe(false);
  });

  it('refuses to stamp a map that names a file not in the project', async () => {
    await write(
      'design/site/home.md',
      homeMap().replace('Home.tsx', 'Gone.tsx'),
    );
    await expect(run('--stamp', 'home')).rejects.toBeInstanceOf(UsageError);
  });
});

describe('site-map --changed', () => {
  const startWatcher = () => udixioChanges().configureServer(server);
  let listeners: Record<string, (file: string) => void>;
  let server: Parameters<
    ReturnType<typeof udixioChanges>['configureServer']
  >[0];
  const edit = async (path: string, text: string, event = 'change') => {
    await write(path, text);
    listeners[event](join(project, path));
    await new Promise((r) => setTimeout(r, 20));
  };

  beforeEach(async () => {
    listeners = {};
    server = {
      config: { root: project },
      watcher: { on: (event, listener) => (listeners[event] = listener) },
    };
    await run('--stamp', 'home');
    await run('--stamp', 'pricing');
    lines = [];
  });

  it('checks everything when no watcher ever ran', async () => {
    await write('src/pages/Home.tsx', 'export const Home = 2;');
    await run('--changed');
    expect(lines).toContain(
      'stale home: src/pages/Home.tsx changed since the map was written',
    );
  });

  it('reads nothing when the journal holds no new change', async () => {
    await startWatcher();
    expect(await run('--changed')).toBe(EXIT_OK);
    expect(lines).toEqual(['site map: no file changed since the last reading']);
  });

  it('reports a page edited while the dev server ran until its map is stamped again', async () => {
    await startWatcher();
    await edit('src/pages/Home.tsx', 'export const Home = 3;');
    expect(await run('--changed')).toBe(EXIT_FINDINGS);
    expect(lines).toContain(
      'stale home: src/pages/Home.tsx changed since the map was written',
    );
    lines = [];
    expect(await run('--changed')).toBe(EXIT_FINDINGS);
    await run('--stamp', 'home');
    lines = [];
    expect(await run('--changed')).toBe(EXIT_OK);
    lines = [];
    await run('--changed');
    expect(lines).toEqual(['site map: no file changed since the last reading']);
  });

  it('reports a page added while the dev server ran, and not the design files', async () => {
    await startWatcher();
    await edit('src/pages/Security.tsx', 'export const S = 1;', 'add');
    await edit('design/site/home.md', homeMap('x'));
    await run('--changed');
    expect(lines).toContain(
      'unmapped src/pages/Security.tsx: no page map reads it',
    );
    expect(lines.some((l) => l.includes('home'))).toBe(false);
  });
});

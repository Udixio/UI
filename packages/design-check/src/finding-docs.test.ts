import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_DOCS_URL } from './docs';
import { createFinding, type Finding, type FindingLevel } from './finding';
import { findingBlocks, findingDocsBase, printFindings } from './finding-docs';
import { FINDING_DOCS } from './finding-docs-table';
import { runLintCommand } from './lint/lint-command';
import { recordIo } from './test-support/command-io';
import { makeProject, type TestProject } from './test-support/project';

// The documentation source of apps/doc, from this package's src folder.
const DOCS_SOURCE = fileURLToPath(
  new URL('../../../apps/doc/src/', import.meta.url),
);

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
  vi.unstubAllEnvs();
});

const finding = (kind: string, level: FindingLevel = 'WARN'): Finding =>
  createFinding(level, kind, 'place', 'detail');

const DOCS = { UDIXIO_DOCS_URL: 'http://docs.example/' };

describe('findingBlocks', () => {
  it('groups the findings of a kind together: INFO blocks first, then WARN, then FAIL, the kinds in the order they first appear', () => {
    const blocks = findingBlocks([
      finding('contrast'),
      finding('tab-height-jump', 'FAIL'),
      finding('contrast'),
      finding('network-busy', 'INFO'),
      finding('theme-palette'),
      finding('contrast', 'FAIL'),
    ]);
    expect(
      blocks.map((block) => [block.level, block.kind, block.findings.length]),
    ).toEqual([
      ['INFO', 'network-busy', 1],
      ['WARN', 'contrast', 2],
      ['WARN', 'theme-palette', 1],
      ['FAIL', 'tab-height-jump', 1],
      ['FAIL', 'contrast', 1],
    ]);
  });
});

describe('printFindings', () => {
  it('prints the INFO lines first and the FAIL lines last, and hands the findings over as values once', async () => {
    const handed: Finding[][] = [];
    const io = {
      ...recordIo(),
      findings: (list: readonly Finding[]) => handed.push([...list]),
    };
    const found = [
      finding('contrast', 'FAIL'),
      finding('network-busy', 'INFO'),
      finding('theme-palette'),
    ];
    await printFindings(io, found, '/nowhere');
    expect(
      io.out
        .filter((line) => /^(INFO|WARN|FAIL) /.test(line))
        .map((line) => line.split(' ')[0]),
    ).toEqual(['INFO', 'WARN', 'FAIL']);
    expect(handed).toEqual([found]);
  });

  it('prints the see line of a kind right after the findings of that kind, not after all of them', async () => {
    const io = recordIo();
    await printFindings(
      io,
      [
        finding('contrast'),
        finding('tab-height-jump', 'FAIL'),
        finding('contrast'),
      ],
      '/nowhere',
      DOCS,
    );
    expect(io.out).toEqual([
      'WARN contrast place: detail',
      'WARN contrast place: detail',
      'see http://docs.example/theme/colors.md',
      'accept: add { "kind": "contrast", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
      'FAIL tab-height-jump place: detail',
      'see http://docs.example/components/tabs.md',
    ]);
  });

  it('prints no see line after an INFO finding, even of a kind that has a page', async () => {
    const io = recordIo();
    await printFindings(io, [finding('contrast', 'INFO')], '/nowhere', DOCS);
    expect(io.out).toEqual(['INFO contrast place: detail']);
  });

  it('prints no see line for a kind with no page', async () => {
    const io = recordIo();
    await printFindings(io, [finding('doctor-node')], '/nowhere', DOCS);
    expect(io.out).toEqual([
      'WARN doctor-node place: detail',
      'accept: add { "kind": "doctor-node", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    ]);
  });

  it('takes the base from the docsUrl of design.json when the variable is not set', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({ docsUrl: 'http://docs.example' }),
    });
    const io = recordIo();
    await printFindings(io, [finding('tab-height-jump')], project.dir, {});
    expect(io.out).toEqual([
      'WARN tab-height-jump place: detail',
      'see http://docs.example/components/tabs.md',
      'accept: add { "kind": "tab-height-jump", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    ]);
  });

  it('prints the accept entry of each WARN kind once, after its see line, and none after a FAIL or an INFO', async () => {
    const io = recordIo();
    await printFindings(
      io,
      [
        finding('contrast'),
        finding('contrast'),
        finding('tab-height-jump', 'FAIL'),
        finding('network-busy', 'INFO'),
      ],
      '/nowhere',
      DOCS,
    );
    expect(io.out).toEqual([
      'INFO network-busy place: detail',
      'WARN contrast place: detail',
      'WARN contrast place: detail',
      'see http://docs.example/theme/colors.md',
      'accept: add { "kind": "contrast", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
      'FAIL tab-height-jump place: detail',
      'see http://docs.example/components/tabs.md',
    ]);
  });

  it('takes the public site when neither the variable nor design.json names a base', async () => {
    project = await makeProject();
    const io = recordIo();
    await printFindings(io, [finding('no-native-buttons')], project.dir, {});
    expect(io.out).toEqual([
      'WARN no-native-buttons place: detail',
      `see ${PUBLIC_DOCS_URL}/components/button.md`,
      'accept: add { "kind": "no-native-buttons", "reason": "<reason>" } to the "accept" list of .udixio/design.json',
    ]);
  });
});

describe('findingDocsBase', () => {
  it('names no base when no FAIL or WARN of a kind with a page is printed, so that none is read', async () => {
    expect(
      await findingDocsBase(
        '/nowhere',
        [finding('doctor-node'), finding('contrast', 'INFO')],
        DOCS,
      ),
    ).toBeNull();
  });

  it('names the base when a finding of a kind with a page is printed', async () => {
    expect(
      await findingDocsBase('/nowhere', [finding('contrast')], DOCS),
    ).toContain('http://docs.example');
  });
});

describe('the lint command', () => {
  it('prints the link of its findings once, after them, before the summary', async () => {
    project = await makeProject({
      'package.json': JSON.stringify({
        dependencies: { '@udixio/ui-react': '1.0.0' },
      }),
      'src/App.tsx':
        'export const App = () => (<div><button>One</button><button>Two</button></div>);\n',
    });
    vi.stubEnv('UDIXIO_DOCS_URL', 'http://docs.example');
    const io = recordIo();
    await runLintCommand(['--project', project.dir], io);
    const links = io.out.filter((line) => line.startsWith('see '));
    expect(links).toEqual(['see http://docs.example/components/button.md']);
    const lastFinding = Math.max(
      ...io.out.flatMap((line, index) =>
        line.startsWith('WARN no-native-buttons') ? [index] : [],
      ),
    );
    expect(io.out.indexOf(links[0])).toBe(lastFinding + 1);
    expect(
      io.out.findIndex((line) => line.startsWith('lint: ')),
    ).toBeGreaterThan(io.out.indexOf(links[0]));
  });
});

describe('FINDING_DOCS', () => {
  // A path names a page of apps/doc: a component overview, a motion reading or a page of the theme and the guides.
  function sourcesOf(path: string): string[] {
    const [area, ...rest] = path.split('/');
    const name = rest.join('/');
    if (area === 'components')
      return ['data/components/' + name + '.overview.mdx'];
    if (area === 'motion')
      return [
        'pages/motion/_' + name + '.astro',
        'pages/motion/' + name + '.astro',
      ];
    return ['data/pages/' + path + '.mdx'];
  }

  it.each(Object.entries(FINDING_DOCS))(
    '%s points at an existing page of apps/doc (%s)',
    (_kind, path) => {
      expect(
        sourcesOf(path).some((source) => existsSync(DOCS_SOURCE + source)),
      ).toBe(true);
    },
  );
});

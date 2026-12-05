import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_DOCS_URL } from './docs';
import { createFinding, type Finding } from './finding';
import { findingDocsPages, printFindingDocs } from './finding-docs';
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

const finding = (kind: string): Finding =>
  createFinding('WARN', kind, 'place', 'detail');

describe('findingDocsPages', () => {
  it('names the page of each kind once, in the order the kinds first appear', () => {
    expect(
      findingDocsPages([
        finding('contrast'),
        finding('tab-height-jump'),
        finding('contrast'),
        finding('theme-palette'),
        finding('pixel-contrast'),
      ]),
    ).toEqual(['theme/colors', 'components/tabs', 'theme/advanced/palettes']);
  });

  it('names nothing for kinds that have no page', () => {
    expect(
      findingDocsPages([
        finding('doctor-node'),
        finding('first-screen-action'),
      ]),
    ).toEqual([]);
  });
});

describe('printFindingDocs', () => {
  it('prints the link of two findings of one kind once, with the base of UDIXIO_DOCS_URL', async () => {
    const io = recordIo();
    await printFindingDocs(
      io,
      [finding('contrast'), finding('contrast')],
      '/nowhere',
      { UDIXIO_DOCS_URL: 'http://localhost:4321/' },
    );
    expect(io.out).toEqual(['see http://localhost:4321/theme/colors.md']);
  });

  it('takes the base from the docsUrl of design.json when the variable is not set', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({ docsUrl: 'http://docs.example' }),
    });
    const io = recordIo();
    await printFindingDocs(io, [finding('tab-height-jump')], project.dir, {});
    expect(io.out).toEqual(['see http://docs.example/components/tabs.md']);
  });

  it('takes the public site when neither the variable nor design.json names a base', async () => {
    project = await makeProject();
    const io = recordIo();
    await printFindingDocs(io, [finding('no-native-buttons')], project.dir, {});
    expect(io.out).toEqual([`see ${PUBLIC_DOCS_URL}/components/button.md`]);
  });

  it('prints nothing for a kind with no page', async () => {
    const io = recordIo();
    await printFindingDocs(io, [finding('doctor-node')], '/nowhere', {});
    expect(io.out).toEqual([]);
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
    expect(io.out[lastFinding + 2]).toBe('');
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

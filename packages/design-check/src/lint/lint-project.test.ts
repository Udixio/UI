import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dispatch } from '../dispatch';
import { EXIT_FINDINGS, EXIT_OK, EXIT_USAGE } from '../exit-codes';
import { formatFinding } from '../finding';
import { THEME_COLOR_KEYS } from '../test-support/lint-rule';
import { lintProject } from './lint-project';
import { LintPathError } from './lint-paths';
import { runLint } from './run-lint';

const created: string[] = [];

/** A project in a temporary folder with these files (path to text), and the Udixio React adapter in its package.json. */
async function project(
  files: Record<string, string>,
  manifest: object = { dependencies: { '@udixio/ui-react': '1.0.0' } },
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'lint-project-'));
  created.push(dir);
  await writeFile(join(dir, 'package.json'), JSON.stringify(manifest));
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
  return dir;
}

afterEach(async () => {
  await Promise.all(
    created.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

const options = { themeColorKeys: THEME_COLOR_KEYS };
const lines = async (dir: string): Promise<string[]> =>
  (await lintProject(dir, options)).findings.map(formatFinding);

describe('lintProject: React', () => {
  it('prints a finding as LEVEL kind file:line: detail', async () => {
    const dir = await project({
      'src/App.tsx':
        'export const App = () => (\n  <main>\n    <p className="bg-blue-500 text-sm" />\n  </main>\n);\n',
    });
    expect(await lines(dir)).toEqual([
      "FAIL no-tailwind-classes src/App.tsx:3: `blue-500` is not one of this theme's colours. Use a theme token instead.",
      expect.stringMatching(
        /^FAIL no-text-style-classes src\/App\.tsx:3: `text-sm` sets the size/,
      ),
    ]);
  });

  it('gives a warning rule the level WARN', async () => {
    const dir = await project({
      'src/App.tsx': 'export const A = () => <div className="grid gap-4" />;',
    });
    expect(await lines(dir)).toEqual([
      expect.stringMatching(/^WARN prefer-flex src\/App\.tsx:1: /),
    ]);
  });

  it('lints the files of the sub-folders, in the order of their paths', async () => {
    const bad = 'export const A = () => <p className="!p-2" />;';
    const dir = await project({
      'src/z.tsx': bad,
      'src/sections/a.jsx': bad,
      'src/a.ts': 'export const x = 1;',
    });
    const found = await lines(dir);
    expect(found.map((line) => line.split(' ')[2])).toEqual([
      'src/a.ts:1:'.replace('src/a.ts', 'src/sections/a.jsx'),
      'src/z.tsx:1:',
    ]);
    expect((await lintProject(dir, options)).files).toBe(3);
  });

  it('leaves out node_modules, generated files and what is not source', async () => {
    const bad = 'export const A = () => <p className="bg-blue-500" />;';
    const dir = await project({
      'src/node_modules/x/a.tsx': bad,
      'src/ui.generated.tsx': bad,
      'src/styles.css': '.a { color: red }',
      'src/ok.tsx': 'export const A = () => <p className="p-2" />;',
    });
    expect(await lintProject(dir, options)).toEqual({ findings: [], files: 1 });
  });

  it('leaves out the test and story files: they show or assert classes on purpose', async () => {
    const dir = await project({
      'src/Button.stories.tsx':
        'export const A = () => <p className="!p-2" />;',
      'src/Button.test.tsx': 'export const B = () => <p className="!p-2" />;',
      'src/Button.tsx': 'export const C = () => <p className="!p-2" />;',
    });
    expect(await lines(dir)).toEqual([
      expect.stringMatching(
        /^WARN no-important-tailwind-classes src\/Button\.tsx:1: /,
      ),
    ]);
  });

  it('puts a file that does not parse among the FAIL findings, and lints the others', async () => {
    const dir = await project({
      'src/broken.tsx': 'export const A = () => <div;',
      'src/ok.tsx': 'export const A = () => <p className="!p-2" />;',
    });
    const found = await lines(dir);
    expect(found).toHaveLength(2);
    expect(found[0]).toMatch(/^FAIL parse-error src\/broken\.tsx:1: /);
    expect(found[1]).toMatch(
      /^WARN no-important-tailwind-classes src\/ok\.tsx:1: /,
    );
  });

  it('keeps what a comment silences in the report, as an INFO with its reason', async () => {
    const dir = await project({
      'src/a.tsx': [
        'export const A = () => (',
        '  <div>',
        '    {/* eslint-disable-next-line udixio/no-text-style-classes -- code reads in monospace */}',
        '    <pre className="font-mono bg-blue-500" />',
        '  </div>',
        ');',
      ].join('\n'),
    });
    const found = await lines(dir);
    expect(found).toHaveLength(2);
    expect(found[0]).toMatch(
      /^INFO lint-silenced src\/a\.tsx:4: no-text-style-classes silenced in source \(code reads in monospace\): /,
    );
    expect(found[1]).toMatch(/^FAIL no-tailwind-classes src\/a\.tsx:4: /);
  });

  it('reports the finding a comment silences as INFO lint-silenced, with its reason', async () => {
    const dir = await project({
      'src/a.tsx': [
        'export const A = () => (',
        '  <div>',
        '    {/* udixio/no-native-buttons -- a slider thumb */}',
        '    <button role="slider" />',
        '  </div>',
        ');',
      ].join('\n'),
    });
    expect(await lines(dir)).toEqual([
      expect.stringMatching(
        /^INFO lint-silenced src\/a\.tsx:4: no-native-buttons silenced in source \(a slider thumb\): Consider using/,
      ),
    ]);
  });

  it('does not silence a finding that another element comes between and the comment', async () => {
    const dir = await project({
      'src/a.tsx':
        'export const A = () => <div>{/* udixio/no-native-buttons -- r */}<p>x</p><button /></div>;',
    });
    expect(await lines(dir)).toEqual([
      expect.stringMatching(/^WARN no-native-buttons src\/a\.tsx:1: /),
    ]);
  });

  it('a disable comment that names no rule silences nothing', async () => {
    const dir = await project({
      'src/a.tsx': [
        'export const A = () => (',
        '  <div>',
        '    {/* eslint-disable-next-line */}',
        '    <pre className="font-mono bg-blue-500" />',
        '  </div>',
        ');',
      ].join('\n'),
    });
    expect(await lines(dir)).toEqual([
      expect.stringMatching(/^FAIL no-text-style-classes src\/a\.tsx:4: /),
      expect.stringMatching(/^FAIL no-tailwind-classes src\/a\.tsx:4: /),
    ]);
  });

  it('skips no-native-buttons when the project has no Udixio UI adapter', async () => {
    const files = {
      'src/a.tsx': 'export const A = () => <button>Go</button>;',
    };
    const without = await project(files, { dependencies: { react: '19' } });
    const withAdapter = await project(files);
    expect(await lines(without)).toEqual([]);
    expect(await lines(withAdapter)).toEqual([
      expect.stringMatching(/^WARN no-native-buttons src\/a\.tsx:1: /),
    ]);
  });

  it('does not read the theme when no file needs it', async () => {
    const dir = await project({ 'src/a.component.html': '<p class="x"></p>' });
    // No themeColorKeys given and no theme.config.ts in the project: reading the theme would throw.
    await expect(lintProject(dir)).resolves.toMatchObject({ files: 0 });
  });

  it('says there is no source folder to lint, as an INFO and not a crash', async () => {
    const dir = await project({});
    expect(await lines(dir)).toEqual([
      'INFO lint-no-source project: no source folder to lint (src): nothing was checked',
    ]);
  });

  it('reads the folders that the tsconfig.json include names, and not src', async () => {
    const dir = await project({
      'tsconfig.json': JSON.stringify({ include: ['app/**/*'] }),
      'app/a.tsx': 'export const A = () => <p className="!p-2" />;',
      'src/b.tsx': 'export const B = () => <p className="!p-2" />;',
    });
    expect(await lines(dir)).toEqual([
      expect.stringMatching(
        /^WARN no-important-tailwind-classes app\/a\.tsx:1: /,
      ),
    ]);
  });

  it('reads the folders it is given, and only those', async () => {
    const dir = await project({
      'src/a.tsx': 'export const A = () => <p className="!p-2" />;',
      'lib/b.tsx': 'export const B = () => <p className="!p-2" />;',
    });
    const { findings } = await lintProject(dir, { ...options, paths: ['lib'] });
    expect(findings.map(formatFinding)).toEqual([
      expect.stringMatching(
        /^WARN no-important-tailwind-classes lib\/b\.tsx:1: /,
      ),
    ]);
  });

  it('refuses a folder or file that does not exist, or that lies outside the project', async () => {
    const dir = await project({ 'src/a.tsx': 'export const A = () => <p />;' });
    await expect(
      lintProject(dir, { ...options, paths: ['nowhere'] }),
    ).rejects.toBeInstanceOf(LintPathError);
    await expect(
      lintProject(dir, { ...options, paths: ['../elsewhere'] }),
    ).rejects.toThrow('outside the project: ../elsewhere');
  });

  it('without a theme in the project, the theme rules are skipped and one INFO says so', async () => {
    const dir = await project({
      'src/a.tsx': 'export const A = () => <p className="bg-primary !p-2" />;',
    });
    const { findings } = await lintProject(dir);
    expect(findings.map(formatFinding)).toEqual([
      expect.stringMatching(
        /^INFO theme-unavailable @udixio\/theme: not installed in the project/,
      ),
      expect.stringMatching(
        /^WARN no-important-tailwind-classes src\/a\.tsx:1: /,
      ),
    ]);
  });
});

describe('lintProject: Angular and Svelte', () => {
  it('prints an INFO lint-unsupported for the Angular templates, never a silent pass', async () => {
    const dir = await project(
      {
        'src/app/app.component.html': '<p class="bg-blue-500"></p>',
        'src/app/card.component.html': '<p class="bg-red-500"></p>',
        'src/index.html': '<app-root></app-root>',
        'src/app/app.component.ts':
          "@Component({ selector: 'app-root', template: '<p></p>' }) export class A {}",
      },
      { dependencies: { '@angular/core': '21' } },
    );
    expect(await lines(dir)).toEqual([
      'INFO lint-unsupported angular: 3 Angular files not linted (src/app/app.component.html, src/app/app.component.ts, src/app/card.component.html): the lint reads React JSX only for now, so these files were not checked against the design rules',
    ]);
  });

  it('prints one INFO lint-unsupported for the Svelte files', async () => {
    const dir = await project(
      { 'src/routes/+page.svelte': '<p class="bg-blue-500"></p>' },
      { dependencies: { svelte: '5' } },
    );
    expect(await lines(dir)).toEqual([
      'INFO lint-unsupported svelte: 1 Svelte file not linted (src/routes/+page.svelte): the lint reads React JSX only for now, so these files were not checked against the design rules',
    ]);
  });

  it('names a few files and elides the rest', async () => {
    const dir = await project(
      Object.fromEntries(
        ['a', 'b', 'c', 'd'].map((name) => [`src/${name}.svelte`, '<p></p>']),
      ),
    );
    const [line] = await lines(dir);
    expect(line).toContain(
      '4 Svelte files not linted (src/a.svelte, src/b.svelte, src/c.svelte, ...)',
    );
  });

  it('says a Svelte file it does not read, and reads no .html file of a React project', async () => {
    const dir = await project(
      {
        'src/a.svelte': '<p></p>',
        'src/b.component.html': '<p></p>',
        'src/c.tsx': 'export const C = () => <p className="!p-2" />;',
      },
      { dependencies: { react: '19', '@udixio/ui-react': '1.0.0' } },
    );
    const found = await lines(dir);
    expect(found.map((line) => line.split(' ').slice(0, 3).join(' '))).toEqual([
      'WARN no-important-tailwind-classes src/c.tsx:1:',
      'INFO lint-unsupported svelte:',
    ]);
  });

  it.each([
    ['a React', { dependencies: { react: '19', '@udixio/ui-react': '1.0.0' } }],
    ['a Svelte', { dependencies: { svelte: '5' } }],
  ])(
    'reads no .html file in %s project: a page written in HTML is not a template',
    async (_, manifest) => {
      const dir = await project(
        {
          'public/landing.html': '<p class="bg-blue-500"></p>',
          'src/app.html': '<div class="!p-2"></div>',
        },
        manifest,
      );
      expect(await lines(dir)).toEqual([]);
    },
  );
});

describe('runLint', () => {
  const run = async (projectDir: string, paths: string[] = []) => {
    const out: string[] = [];
    const err: string[] = [];
    const code = await runLint(
      projectDir,
      paths,
      { stdout: (line) => out.push(line), stderr: (line) => err.push(line) },
      options,
    );
    return { code, out, err };
  };

  it('exits 1 on a FAIL and prints the findings, the counts and the count per rule', async () => {
    const dir = await project({
      'src/a.tsx':
        'export const A = () => <p className="bg-blue-500 !p-2 grid" />;',
    });
    const { code, out } = await run(dir);
    expect(code).toBe(EXIT_FINDINGS);
    expect(out.slice(-4)).toEqual([
      'lint: 1 files, 1 errors, 2 warnings',
      '  no-important-tailwind-classes: 1',
      '  no-tailwind-classes: 1',
      '  prefer-flex: 1',
    ]);
    expect(out).toContainEqual(
      expect.stringMatching(/^FAIL no-tailwind-classes src\/a\.tsx:1: /),
    );
  });

  it('exits 0 when there are warnings only', async () => {
    const dir = await project({
      'src/a.tsx': 'export const A = () => <p className="!p-2" />;',
    });
    expect((await run(dir)).code).toBe(EXIT_OK);
  });

  it('prints a WARN the project accepts as an INFO accepted line, with its reason, and counts no warning for it', async () => {
    const dir = await project({
      'src/a.tsx': 'export const A = () => <p className="!p-2" />;',
      '.udixio/design.json': JSON.stringify({
        accept: [
          {
            kind: 'no-important-tailwind-classes',
            where: 'src/a.tsx',
            reason: 'the modal needs the padding',
          },
        ],
      }),
    });
    const { code, out } = await run(dir);
    expect(code).toBe(EXIT_OK);
    expect(out).toContain(
      'INFO accepted no-important-tailwind-classes src/a.tsx:1: the modal needs the padding',
    );
    expect(out.some((line) => line.startsWith('WARN '))).toBe(false);
    expect(out.at(-1)).toBe('lint: 1 files, 0 errors, 0 warnings');
  });

  it('never accepts a FAIL: the error still exits 1', async () => {
    const dir = await project({
      'src/a.tsx': 'export const A = () => <p className="bg-blue-500" />;',
      '.udixio/design.json': JSON.stringify({
        accept: [{ kind: 'no-tailwind-classes', reason: 'the brand blue' }],
      }),
    });
    const { code, out } = await run(dir);
    expect(code).toBe(EXIT_FINDINGS);
    expect(out).toContainEqual(
      expect.stringMatching(/^FAIL no-tailwind-classes src\/a\.tsx:1: /),
    );
    expect(out.some((line) => line.startsWith('INFO accepted'))).toBe(false);
  });

  it('exits 0 on an Angular project, with its INFO', async () => {
    const dir = await project(
      { 'src/a.component.html': '<p></p>' },
      { dependencies: { '@angular/core': '21' } },
    );
    const { code, out } = await run(dir);
    expect(code).toBe(EXIT_OK);
    expect(out[0]).toMatch(/^INFO lint-unsupported angular: /);
    expect(out.at(-1)).toBe('lint: 0 files, 0 errors, 0 warnings');
  });
});

describe('the lint command', () => {
  it('is registered in the dispatcher and runs on the project it is given', async () => {
    const dir = await project(
      { 'src/a.component.html': '<p></p>' },
      { dependencies: { '@angular/core': '21' } },
    );
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      expect(await dispatch(['lint', '--project', dir])).toBe(EXIT_OK);
      expect(log).toHaveBeenCalledWith(
        expect.stringMatching(/^INFO lint-unsupported angular: /),
      );
    } finally {
      log.mockRestore();
    }
  });

  it('names the folders to lint after the flags: a path outside the project or missing is a usage error', async () => {
    const dir = await project({ 'src/a.tsx': 'export const A = () => <p />;' });
    const missing: string[] = [];
    expect(
      await dispatch(['lint', '--project', dir, 'nowhere'], {
        stdout: () => undefined,
        stderr: (line) => missing.push(line),
      }),
    ).toBe(EXIT_USAGE);
    expect(missing.join('\n')).toBe(
      'no such file or folder: nowhere\nusage: udixio-design lint [--project <dir>] [paths...]',
    );
    const outside: string[] = [];
    expect(
      await dispatch(['lint', '/some/dir'], {
        stdout: () => undefined,
        stderr: (line) => outside.push(line),
      }),
    ).toBe(EXIT_USAGE);
    expect(outside[0]).toMatch(/^outside the project: \/some\/dir\n/);
  });

  it('is listed in the usage', async () => {
    const out: string[] = [];
    await dispatch(['--help'], { stdout: (line) => out.push(line) });
    expect(out.join('\n')).toMatch(/lint +checks the project's source/);
  });
});

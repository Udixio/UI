import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  diagnose,
  nodeIsSupported,
  projectFindings,
  runAsFinding,
  runDoctor,
  shellQuote,
} from './doctor';
import { dispatch } from './dispatch';
import { formatFinding } from './finding';
import { detectProject } from './project-kind';
import { recordIo } from './test-support/command-io';
import { startTestServer, type TestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

describe('nodeIsSupported', () => {
  it('compares major and minor with the minimum', () => {
    expect(nodeIsSupported('22.18.0')).toBe(true);
    expect(nodeIsSupported('24.1.0')).toBe(true);
    expect(nodeIsSupported('22.17.9')).toBe(false);
    expect(nodeIsSupported('22.13.0')).toBe(false);
    expect(nodeIsSupported('20.19.0')).toBe(false);
    expect(nodeIsSupported('18.0.0', [18, 0])).toBe(true);
  });
});

describe('runAsFinding', () => {
  it('names the node call of the running cli.js: its absolute path, quoted for a POSIX shell', () => {
    expect(formatFinding(runAsFinding('/opt/tools/cli.js', '/work'))).toBe(
      "INFO doctor-run run as: node '/opt/tools/cli.js'",
    );
  });

  it('resolves a relative path against the working directory, and escapes a single quote', () => {
    expect(
      formatFinding(runAsFinding("bin/it's/cli.js", '/work', 'linux')),
    ).toBe("INFO doctor-run run as: node '/work/bin/it'\\''s/cli.js'");
  });

  it('quotes a path with spaces for Windows shells with double quotes', () => {
    expect(shellQuote('C:\\Program Files\\cli.js', 'win32')).toBe(
      '"C:\\Program Files\\cli.js"',
    );
    expect(shellQuote('/opt/a b/cli.js', 'linux')).toBe("'/opt/a b/cli.js'");
  });

  it('is part of the diagnosis, on the line after the node version', async () => {
    const dir = await makeProject({ 'package.json': '{}' });
    project = dir;
    const lines = (await diagnose(dir.dir, null)).map(formatFinding);
    const node = lines.findIndex((line) => line.startsWith('INFO doctor-node'));
    expect(lines[node + 1]).toMatch(/^INFO doctor-run run as: node '.+'$/);
  });
});

describe('projectFindings', () => {
  const lines = (manifest: Parameters<typeof detectProject>[0]): string[] =>
    projectFindings(detectProject(manifest)).map(formatFinding);

  it('reports what is in place as INFO and what is missing as WARN, with what it costs', () => {
    expect(
      lines({
        dependencies: {
          react: '19',
          '@udixio/theme': '5',
          '@udixio/ui-react': '5',
        },
        devDependencies: { vite: '8', tailwindcss: '4' },
      }),
    ).toEqual([
      'INFO doctor-project project: react, vite, tailwind',
      'INFO doctor-theme @udixio/theme: a dependency',
      'WARN doctor-motion @udixio/motion: not a dependency: animation has no Udixio tokens to use',
      'INFO doctor-components @udixio/ui-*: @udixio/ui-react',
    ]);
  });

  it('says the components are optional, and names the other libraries a project uses', () => {
    const found = lines({
      dependencies: {
        svelte: '5',
        '@udixio/theme': '5',
        '@udixio/motion': '1',
        bootstrap: '5',
        gsap: '3',
      },
    });
    expect(found).toContain(
      'INFO doctor-components @udixio/ui-*: none installed (the components are optional)',
    );
    expect(found).toContain(
      'INFO doctor-other-ui project: also uses bootstrap',
    );
    expect(found).toContain(
      'INFO doctor-other-animation project: also uses gsap',
    );
  });

  it('warns about a project that has no framework dependency', () => {
    expect(lines({})[0]).toMatch(
      /^WARN doctor-project project: no React, Angular, Svelte or Vue/,
    );
  });
});

describe('diagnose', () => {
  it('reports the node, the browser, the project, the way the page is served and the docs', async () => {
    server = await startTestServer({
      '/llms.txt': { type: 'text/plain', body: 'index' },
    });
    project = await makeProject({
      'package.json': JSON.stringify({ dependencies: { react: '19' } }),
      '.udixio/design.json': JSON.stringify({
        command: 'npm start -- --port {port}',
        docsUrl: server.origin,
      }),
    });
    const findings = (await diagnose(project.dir, null)).map(formatFinding);
    expect(findings[0]).toMatch(/^INFO doctor-node node: \d+\./);
    expect(
      findings.some((line) =>
        /^(INFO|WARN) doctor-browser browser: /.test(line),
      ),
    ).toBe(true);
    expect(findings).toContain('INFO doctor-project project: react');
    expect(findings).toContain(
      'INFO doctor-serve serve: starts "npm start -- --port {port}" (.udixio/design.json)',
    );
    expect(findings).toContain('INFO doctor-docs docs: ' + server.origin);
  });

  it('warns that the docs cannot be read and that nothing can be served, without failing', async () => {
    project = await makeProject({
      'package.json': '{}',
      '.udixio/design.json': JSON.stringify({ docsUrl: 'http://127.0.0.1:1' }),
    });
    const io = recordIo();
    expect(await runDoctor(['--project', project.dir], io)).toBe(0);
    const text = io.out.join('\n');
    expect(text).toMatch(/WARN doctor-serve serve: no server to use/);
    expect(text).toMatch(
      /WARN doctor-docs docs: http:\/\/127\.0\.0\.1:1 .*docs pages cannot be read/,
    );
  });

  it('prints the findings as JSON with --json', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    await runDoctor(
      ['--project', project.dir, '--json', '--url', 'http://localhost:1'],
      io,
    );
    const report = JSON.parse(io.out.join('\n'));
    expect(report.projectDir).toBe(project.dir);
    expect(
      report.findings.find(
        (finding: { kind: string }) => finding.kind === 'doctor-serve',
      ),
    ).toEqual({
      level: 'INFO',
      kind: 'doctor-serve',
      message: 'serve: http://localhost:1 (--url)',
    });
  });
});

describe('runDoctor: accepted findings', () => {
  it('prints a WARN the project accepts as an INFO accepted line with its reason, and a FAIL is printed as it is', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({
        docsUrl: 'http://127.0.0.1:1',
        accept: [
          {
            kind: 'doctor-project',
            where: 'project',
            reason: 'the manifest comes with the next step',
          },
          { kind: 'doctor-config', reason: 'a failure is never accepted' },
        ],
      }),
    });
    const io = recordIo();
    expect(await runDoctor(['--project', project.dir], io)).toBe(0);
    const text = io.out.join('\n');
    expect(text).toContain(
      'INFO accepted doctor-project project: the manifest comes with the next step',
    );
    expect(text).not.toMatch(/WARN doctor-project project: no package\.json/);
  });

  it('reports an accept entry without a reason as a FAIL doctor-config, and accepts nothing', async () => {
    project = await makeProject({
      'package.json': '{}',
      '.udixio/design.json': JSON.stringify({
        docsUrl: 'http://127.0.0.1:1',
        accept: [{ kind: 'doctor-serve' }],
      }),
    });
    const io = recordIo();
    expect(await runDoctor(['--project', project.dir], io)).toBe(1);
    expect(io.out.join('\n')).toMatch(
      /FAIL doctor-config config: .*accept\[0\] needs a "reason"/,
    );
  });
});

describe('runDoctor: what it cannot read', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reports a browser variable that names no executable as FAIL doctor-browser, without crashing', async () => {
    vi.stubEnv('UDIXIO_DESIGN_BROWSER', '/nonexistent/browser-for-the-test');
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    expect(await runDoctor(['--project', project.dir], io)).toBe(1);
    expect(io.out.join('\n')).toMatch(
      /^FAIL doctor-browser browser: UDIXIO_DESIGN_BROWSER names \/nonexistent\/browser-for-the-test/m,
    );
  });

  it('reports a design.json that does not hold a valid field as FAIL doctor-config, without crashing', async () => {
    project = await makeProject({
      'package.json': '{}',
      '.udixio/design.json': JSON.stringify({ port: 'x' }),
    });
    const io = recordIo();
    expect(await runDoctor(['--project', project.dir], io)).toBe(1);
    expect(io.out.join('\n')).toMatch(
      /^FAIL doctor-config config: \.udixio\/design\.json: "port" must be a whole number/m,
    );
  });

  it('still says how the page would be served when a design.json is broken and a --url is given', async () => {
    project = await makeProject({
      'package.json': '{}',
      '.udixio/design.json': '{ not json',
    });
    const io = recordIo();
    await runDoctor(
      ['--project', project.dir, '--url', 'http://localhost:5173'],
      io,
    );
    expect(io.out.join('\n')).toMatch(
      /^INFO doctor-serve serve: http:\/\/localhost:5173 \(--url\)$/m,
    );
  });
});

describe('runDoctor --write', () => {
  it('records .udixio/design.json with the page to check when there is none', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    expect(await runDoctor(['--project', project.dir, '--write'], io)).toBe(0);
    expect(
      JSON.parse(
        await readFile(join(project.dir, '.udixio', 'design.json'), 'utf8'),
      ),
    ).toEqual({
      paths: ['/'],
    });
    expect(io.out.join('\n')).toMatch(
      /^INFO doctor-config \.udixio\/design\.json: written/m,
    );
  });

  it('records the server given with --url', async () => {
    project = await makeProject({ 'package.json': '{}' });
    await runDoctor(
      ['--project', project.dir, '--write', '--url', 'http://localhost:5173'],
      recordIo(),
    );
    expect(
      JSON.parse(
        await readFile(join(project.dir, '.udixio', 'design.json'), 'utf8'),
      ),
    ).toEqual({
      url: 'http://localhost:5173',
      paths: ['/'],
    });
  });

  it('leaves a design.json that is already there as it is', async () => {
    const existing = JSON.stringify({
      command: 'npm start -- --port {port}',
      paths: ['/', '/docs'],
    });
    project = await makeProject({
      'package.json': '{}',
      '.udixio/design.json': existing,
    });
    const io = recordIo();
    await runDoctor(['--project', project.dir, '--write'], io);
    expect(
      await readFile(join(project.dir, '.udixio', 'design.json'), 'utf8'),
    ).toBe(existing);
    expect(io.out.join('\n')).toMatch(/already there: left as it is/);
  });

  it('refuses a --url that is not an origin, as the other commands do', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const err: string[] = [];
    expect(
      await dispatch(
        ['doctor', '--project', project.dir, '--write', '--url', 'file:///etc'],
        {
          stdout: () => undefined,
          stderr: (line) => err.push(line),
        },
      ),
    ).toBe(2);
    expect(err[0]).toMatch(/^--url needs an origin/);
    await expect(
      readFile(join(project.dir, '.udixio', 'design.json'), 'utf8'),
    ).rejects.toThrow();
  });
});

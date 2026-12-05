import { afterEach, describe, expect, it } from 'vitest';
import {
  diagnose,
  nodeIsSupported,
  projectFindings,
  runDoctor,
} from './doctor';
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
    expect(nodeIsSupported('22.13.0')).toBe(true);
    expect(nodeIsSupported('24.1.0')).toBe(true);
    expect(nodeIsSupported('22.12.9')).toBe(false);
    expect(nodeIsSupported('20.19.0')).toBe(false);
    expect(nodeIsSupported('18.0.0', [18, 0])).toBe(true);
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

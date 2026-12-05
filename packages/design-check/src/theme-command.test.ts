import { afterEach, describe, expect, it } from 'vitest';
import { dispatch } from './dispatch';
import { makeProject, type TestProject } from './test-support/project';
import { runTheme } from './theme-command';

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
});

describe('theme command', () => {
  it('reports a project without @udixio/theme as INFO and exits 0', async () => {
    project = await makeProject({
      'package.json': '{}',
      'theme.config.ts': 'export default {};\n',
    });
    const out: string[] = [];
    const code = await runTheme(['--project', project.dir], {
      stdout: (line) => out.push(line),
      stderr: () => undefined,
    });
    expect(code).toBe(0);
    expect(out.join('\n')).toMatch(/^INFO theme-unavailable @udixio\/theme: /m);
    expect(out.join('\n')).toMatch(/^theme: 0 warnings$/m);
  });

  it('takes no positional argument: a usage error that names the command usage', async () => {
    const err: string[] = [];
    const code = await dispatch(['theme', 'stray'], {
      stdout: () => undefined,
      stderr: (line) => err.push(line),
    });
    expect(code).toBe(2);
    expect(err.join('\n')).toMatch(
      /usage: udixio-design theme \[--project <dir>\]/,
    );
  });
});

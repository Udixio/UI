import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { run } from '../lib/cli';
import { templateHeader } from '../lib/manifest';

const PACKAGE = '@udixio/ui-react';

/** A throwaway app, with a fake installed @udixio/ui-react whose templates a test chooses. */
export function createApp(options: { prettier?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'udixio-app-'));
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'app', private: true }),
  );
  if (options.prettier) {
    const require = createRequire(import.meta.url);
    const prettierDir = dirname(require.resolve('prettier/package.json'));
    mkdirSync(join(root, 'node_modules'), { recursive: true });
    symlinkSync(prettierDir, join(root, 'node_modules', 'prettier'), 'dir');
  }
  const packageDir = join(root, 'node_modules', '@udixio', 'ui-react');

  const app = {
    root,
    /** Installs a version of the adapter whose button template is `template`. */
    install(version: string, templates: Record<string, string>) {
      rmSync(packageDir, { recursive: true, force: true });
      mkdirSync(join(packageDir, 'dist', 'registry'), { recursive: true });
      writeFileSync(
        join(packageDir, 'package.json'),
        JSON.stringify({
          name: PACKAGE,
          version,
          exports: { './package.json': './package.json' },
        }),
      );
      const items = Object.entries(templates).map(([name, code]) => {
        const file = `${name}/${name[0].toUpperCase()}${name.slice(1)}.tsx`;
        mkdirSync(join(packageDir, 'dist', 'registry', name), {
          recursive: true,
        });
        writeFileSync(
          join(packageDir, 'dist', 'registry', file),
          templateHeader(PACKAGE, name) + code,
        );
        return { name, file };
      });
      writeFileSync(
        join(packageDir, 'dist', 'registry', 'registry.json'),
        JSON.stringify({
          schemaVersion: 1,
          package: PACKAGE,
          version,
          framework: 'react',
          items,
        }),
      );
    },
    async udixio(...argv: string[]) {
      const out: string[] = [];
      const err: string[] = [];
      const code = await run(argv, {
        log: (l) => out.push(l),
        error: (l) => err.push(l),
        cwd: root,
      });
      return { code, out: out.join('\n'), err: err.join('\n') };
    },
    read: (path: string) => readFileSync(join(root, path), 'utf8'),
    write(path: string, content: string) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    },
    dispose: () => rmSync(root, { recursive: true, force: true }),
  };
  return app;
}

/** A small button template, in the shape of the real one: markup over `useButton`. */
export const buttonV1 = `import { useButton, type ReactButtonProps, Icon } from '@udixio/ui-react';

export const Button = (props: ReactButtonProps) => {
  const button = useButton(props);
  if (!button.hasVisibleLabel) return null;
  return (
    <button {...button.root.props}>
      {button.icon && <Icon icon={button.icon} className={button.styles.icon} />}
      <span className={button.styles.label}>{button.content}</span>
    </button>
  );
};
`;

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { buttonV1, createApp } from './fixture';

const COPY = 'src/components/udixio/Button.tsx';

/** The app's edit: the icon moves after the label. */
const moveIconAfterLabel = (code: string) =>
  code.replace(
    `      {button.icon && <Icon icon={button.icon} className={button.styles.icon} />}
      <span className={button.styles.label}>{button.content}</span>
`,
    `      <span className={button.styles.label}>{button.content}</span>
      {button.icon && <Icon icon={button.icon} className={button.styles.icon} />}
`,
  );

/** The package's fix, on a line the app did not touch. */
const fixEmptyLabel = (code: string) =>
  code.replace(
    'if (!button.hasVisibleLabel) return null;',
    'if (!button.hasVisibleLabel) return <></>;',
  );

describe('udixio CLI', () => {
  let app: ReturnType<typeof createApp>;
  afterEach(() => app.dispose());

  describe('add', () => {
    beforeEach(() => {
      app = createApp();
      app.install('5.1.0', { button: buttonV1 });
    });

    it('copies the template, keeps it as the merge base and records its version', async () => {
      const result = await app.udixio('add', 'button');

      expect(result.code).toBe(0);
      expect(result.out).toBe(
        `Copied button from @udixio/ui-react 5.1.0 to ${COPY}.`,
      );
      const copy = app.read(COPY);
      expect(copy).toContain(
        '// Copied from @udixio/ui-react by `udixio add button`',
      );
      expect(copy).toContain(buttonV1);
      expect(app.read('.udixio/base/button/Button.tsx')).toBe(copy);
      expect(JSON.parse(app.read('udixio.lock.json'))).toEqual({
        lockfileVersion: 1,
        components: {
          button: {
            framework: 'react',
            package: '@udixio/ui-react',
            version: '5.1.0',
            file: COPY,
          },
        },
      });
    });

    it('writes the copy where --dir says', async () => {
      await app.udixio('add', 'button', '--dir', 'app/ui');
      expect(existsSync(join(app.root, 'app/ui/Button.tsx'))).toBe(true);
    });

    it('refuses to copy a component twice, and points to update', async () => {
      await app.udixio('add', 'button');
      const again = await app.udixio('add', 'button');
      expect(again.code).toBe(1);
      expect(again.out).toContain('run `udixio update button`');
    });

    it('names the templates available when the name is unknown', async () => {
      const result = await app.udixio('add', 'slider');
      expect(result.code).toBe(1);
      expect(result.err).toContain(
        'has no template named "slider". Available: button.',
      );
    });
  });

  it('says what to install when no adapter is installed', async () => {
    app = createApp();
    const result = await app.udixio('add', 'button');
    expect(result.code).toBe(1);
    expect(result.err).toContain('No Udixio adapter is installed');
  });

  describe('update', () => {
    beforeEach(async () => {
      app = createApp();
      app.install('5.1.0', { button: buttonV1 });
      await app.udixio('add', 'button');
    });

    it("merges the package's fix into the app's edited copy when they touch different lines", async () => {
      app.write(COPY, moveIconAfterLabel(app.read(COPY)));
      app.install('5.2.0', { button: fixEmptyLabel(buttonV1) });

      const result = await app.udixio('update', 'button');

      expect(result.code).toBe(0);
      expect(result.out).toBe(
        'button: merged @udixio/ui-react 5.2.0 into your copy, without conflict.',
      );
      const copy = app.read(COPY);
      expect(copy).toContain('return <></>;');
      expect(copy).toContain(moveIconAfterLabel(fixEmptyLabel(buttonV1)));
      expect(
        JSON.parse(app.read('udixio.lock.json')).components.button.version,
      ).toBe('5.2.0');
      expect(app.read('.udixio/base/button/Button.tsx')).toContain(
        'return <></>;',
      );
      expect(app.read('.udixio/base/button/Button.tsx')).not.toBe(copy);
    });

    it('leaves conflict markers where both changed the same lines, and blocks the next update until they are resolved', async () => {
      app.write(
        COPY,
        app
          .read(COPY)
          .replace('return null;', 'return <span>Missing label</span>;'),
      );
      app.install('5.2.0', { button: fixEmptyLabel(buttonV1) });

      const result = await app.udixio('update', 'button');

      expect(result.code).toBe(1);
      expect(result.out).toContain('with 1 conflict');
      const copy = app.read(COPY);
      expect(copy).toContain(`<<<<<<< yours (${COPY})`);
      expect(copy).toContain('>>>>>>> @udixio/ui-react 5.2.0');

      const status = await app.udixio('status', '--check');
      expect(status.code).toBe(1);
      expect(status.out).toContain('conflicts to resolve');

      const again = await app.udixio('update', 'button');
      expect(again.code).toBe(1);
      expect(again.out).toContain('still has conflicts');

      app.write(
        COPY,
        copy.replace(
          /<<<<<<<[^]*>>>>>>> [^\n]*\n/,
          '  if (!button.hasVisibleLabel) return <span>Missing label</span>;\n',
        ),
      );
      const resolved = await app.udixio('status', '--check');
      expect(resolved.code).toBe(0);
      expect(resolved.out).toContain('edited, up to date');
    });

    it('replaces a copy the app never edited', async () => {
      app.install('5.2.0', { button: fixEmptyLabel(buttonV1) });
      const result = await app.udixio('update');
      expect(result.out).toBe(
        'button: replaced with the template of @udixio/ui-react 5.2.0 (the copy had no edits).',
      );
      expect(app.read(COPY)).toContain(fixEmptyLabel(buttonV1));
    });

    it('only records the new version when the template did not change', async () => {
      app.write(COPY, moveIconAfterLabel(app.read(COPY)));
      app.install('5.2.0', { button: buttonV1 });

      const status = await app.udixio('status', '--check');
      expect(status.code).toBe(0);
      expect(status.out).toContain('template unchanged in 5.2.0');

      const result = await app.udixio('update', 'button');
      expect(result.out).toBe(
        'button: the template did not change from 5.1.0 to 5.2.0.',
      );
      expect(app.read(COPY)).toContain(moveIconAfterLabel(buttonV1));
      expect(
        JSON.parse(app.read('udixio.lock.json')).components.button.version,
      ).toBe('5.2.0');
    });
  });

  describe('status and diff', () => {
    beforeEach(async () => {
      app = createApp();
      app.install('5.1.0', { button: buttonV1 });
      await app.udixio('add', 'button');
      app.write(COPY, moveIconAfterLabel(app.read(COPY)));
      app.install('5.2.0', { button: fixEmptyLabel(buttonV1) });
    });

    it('status --check fails while an update waits, and passes once it is merged', async () => {
      const before = await app.udixio('status', '--check');
      expect(before.code).toBe(1);
      expect(before.out).toContain(
        `button  ${COPY}  @udixio/ui-react 5.1.0  edited, update available (5.1.0 → 5.2.0)`,
      );

      await app.udixio('update');
      const after = await app.udixio('status', '--check');
      expect(after.code).toBe(0);
      expect(after.out).toBe(
        `button  ${COPY}  @udixio/ui-react 5.2.0  edited, up to date`,
      );
    });

    it("diff shows the app's changes and the package's changes apart", async () => {
      const result = await app.udixio('diff', 'button');
      const [yours, upstream] = result.out.split(
        "# button: the package's changes",
      );

      expect(yours).toContain(
        '# button: your changes since @udixio/ui-react 5.1.0',
      );
      expect(yours).toContain('+++ yours/Button.tsx');
      expect(yours).not.toContain('return <></>');
      expect(upstream).toContain('from 5.1.0 to 5.2.0');
      expect(upstream).toContain(
        '+  if (!button.hasVisibleLabel) return <></>;',
      );
      expect(upstream).not.toContain('yours/');
    });
  });

  describe("with the app's Prettier", () => {
    beforeEach(async () => {
      app = createApp({ prettier: true });
      app.write(
        '.prettierrc',
        JSON.stringify({ singleQuote: true, printWidth: 60 }),
      );
      app.install('5.1.0', { button: buttonV1 });
      await app.udixio('add', 'button');
    });

    it('formats the copy as the app formats its code', () => {
      const copy = app.read(COPY);
      expect(copy).toContain(
        "import {\n  useButton,\n  type ReactButtonProps,\n  Icon,\n} from '@udixio/ui-react';",
      );
      expect(copy.split('\n').every((line) => line.length <= 100)).toBe(true);
    });

    it('still merges cleanly after the app changes its formatting settings', async () => {
      app.write(
        '.prettierrc',
        JSON.stringify({ singleQuote: true, printWidth: 120, semi: false }),
      );
      app.write(
        COPY,
        app
          .read(COPY)
          .replace(
            '<button {...button.root.props}>',
            '<button {...button.root.props} data-app>',
          ),
      );
      app.install('5.2.0', { button: fixEmptyLabel(buttonV1) });

      const result = await app.udixio('update', 'button');

      expect(result.code).toBe(0);
      expect(result.out).toContain('without conflict');
      expect(app.read(COPY)).toContain('return <></>');
      expect(app.read(COPY)).toContain('data-app');
    });
  });
});

// The theme of the builder as data: its link, its history and the file it exports (src/lib/theme-draft.ts, theme-export.ts).
// Plain Node loads the modules under test from their TypeScript sources.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import * as prettier from 'prettier';
import { loader } from '@udixio/theme';
import { defineConfig } from '@udixio/tailwind';
import {
  createThemeDraft,
  createThemeHistory,
  decodeThemeDraft,
  encodeThemeDraft,
  parseHex,
  pushThemeDraft,
  redoThemeDraft,
  undoThemeDraft,
} from '../src/lib/theme-draft.ts';
import { themeConfigSource } from '../src/lib/theme-export.ts';

const plain = createThemeDraft({ sourceColor: '#0066ff' });
const full = createThemeDraft({
  sourceColor: '#ff5a1f',
  contrast: 0.3,
  backgroundLevel: 3,
  backgroundTint: -0.5,
  palettes: { secondary: { hue: 120.25, chroma: 30 }, error: { hue: 12 } },
  ownPalettes: [
    { name: 'sunset', hue: 34, chroma: 80 },
    { name: 'deepSea', hue: 220.5, chroma: 40 },
  ],
  roles: {
    primaryContainer: { light: 68 },
    surfaceContainerHigh: { light: 90, dark: 14 },
    onSunset: { dark: 100 },
  },
  fonts: { expressive: 'bricolage-grotesque', neutral: 'inter' },
});

test('parseHex reads the long and the short form, and nothing else', () => {
  assert.equal(parseHex(' #06F '), '#0066ff');
  assert.equal(parseHex('0066FF'), '#0066ff');
  assert.equal(parseHex('#0066f'), null);
  assert.equal(parseHex('blue'), null);
});

test('a link holds what differs from a new theme, and reads back as it was', () => {
  assert.equal(encodeThemeDraft(plain), 'source=0066ff');
  assert.deepEqual(decodeThemeDraft(`#${encodeThemeDraft(plain)}`), plain);
  assert.deepEqual(decodeThemeDraft(`#${encodeThemeDraft(full)}`), full);
});

test('a neutral palette set by hand wins over the tint of the backgrounds', () => {
  const draft = { ...full, palettes: { neutral: { chroma: 4 } } };
  assert.equal(decodeThemeDraft(encodeThemeDraft(draft)).backgroundTint, 0);
});

test('a font and a palette of the same name keep apart in a link', () => {
  const draft = {
    ...plain,
    palettes: { neutral: { chroma: 4 } },
    fonts: { ...plain.fonts, neutral: 'lora' },
  };
  assert.deepEqual(decodeThemeDraft(encodeThemeDraft(draft)), draft);
});

test('a link without a color is no theme, and wrong values are ignored', () => {
  assert.equal(decodeThemeDraft('#section-preview'), null);
  assert.equal(decodeThemeDraft('#source=zzz'), null);
  assert.deepEqual(
    decodeThemeDraft(
      [
        '#source=0066ff&contrast=9&level=&tint=x&primary=h999&error=;alert(1)',
        'own=primary:h1c1,onBrand:h1c1,constructor:h1c1,a b:h1c1,noChroma:h1,tooMuch:h1c999',
        'roles=primary:l101,unknown:l40,brand:l40,surface',
        'font-expressive=comic-sans&font-neutral=',
      ].join('&'),
    ),
    plain,
  );
  // The first palette of a name is the one that stays.
  assert.deepEqual(
    decodeThemeDraft('#source=0066ff&own=brand:h1c2,brand:h3c4').ownPalettes,
    [{ name: 'brand', hue: 1, chroma: 2 }],
  );
});

test('the history goes back and forth, and a new change drops what was undone', () => {
  let history = pushThemeDraft(createThemeHistory(plain), full);
  assert.equal(pushThemeDraft(history, { ...full }), history);
  history = undoThemeDraft(history);
  assert.deepEqual(history.present, plain);
  assert.equal(undoThemeDraft(history), history);
  assert.deepEqual(redoThemeDraft(history).present, full);
  const other = { ...plain, contrast: 1 };
  assert.deepEqual(pushThemeDraft(history, other).future, []);
});

test('the exported file holds only what was changed', () => {
  assert.equal(
    themeConfigSource(plain),
    [
      "import { defineConfig } from '@udixio/tailwind';",
      '',
      'export default defineConfig({',
      "  sourceColor: '#0066ff',",
      '});',
      '',
    ].join('\n'),
  );
});

test('the exported file is written as Prettier writes it', async () => {
  const source = themeConfigSource(full);
  assert.equal(
    await prettier.format(source, { parser: 'typescript', singleQuote: true }),
    source,
  );
});

test('the exported file compiles in a strict project', () => {
  // Beside the site, where an application resolves the packages from.
  const name = fileURLToPath(
    new URL('../exported.theme.config.ts', import.meta.url),
  );
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, getSourceFile } = host;
  const source = themeConfigSource(full);
  host.fileExists = (file) => file === name || fileExists(file);
  host.getSourceFile = (file, ...rest) =>
    file === name
      ? ts.createSourceFile(file, source, ts.ScriptTarget.ES2022)
      : getSourceFile(file, ...rest);
  const program = ts.createProgram([name], options, host);
  const file = program.getSourceFile(name);
  const problems = [
    ...program.getSyntacticDiagnostics(file),
    ...program.getSemanticDiagnostics(file),
  ].map(({ messageText }) => ts.flattenDiagnosticMessageText(messageText, ' '));
  assert.deepEqual(problems, []);
});

test('the exported file gives the theme that was composed', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'theme-export-'));
  try {
    const file = join(directory, 'theme.config.ts');
    writeFileSync(
      file,
      themeConfigSource(full).replaceAll(
        /from '(@udixio\/[a-z]+)'/g,
        (_, name) => `from '${import.meta.resolve(name)}'`,
      ),
    );
    const { default: config } = await import(file);
    const exported = await loader(config, false);
    const sourceOnly = await loader(
      defineConfig({ sourceColor: full.sourceColor }),
      false,
    );
    const tone = (theme, role) => Math.round(theme.colors.get(role).tone);

    assert.equal(exported.context.contrastLevel, 0.3);
    assert.equal(exported.palettes.get('secondary').hue, 120.25);
    assert.equal(exported.palettes.get('secondary').chroma, 30);
    assert.equal(
      exported.palettes.get('neutral').chroma,
      sourceOnly.palettes.get('neutral').chroma * 0.5,
    );
    assert.equal(exported.palettes.get('sunset').hue, 34);
    assert.equal(exported.palettes.get('deepSea').chroma, 40);
    assert.deepEqual(config.fontFamily, {
      expressive: ['Bricolage Grotesque', 'sans-serif'],
      neutral: ['Inter', 'sans-serif'],
    });

    exported.context.update({ isDark: false });
    sourceOnly.context.update({ isDark: false });
    assert.ok(tone(exported, 'surface') < tone(sourceOnly, 'surface'));
    assert.equal(tone(exported, 'primaryContainer'), 68);
    assert.equal(tone(exported, 'surfaceContainerHigh'), 90);
    exported.context.update({ isDark: true });
    assert.equal(tone(exported, 'surfaceContainerHigh'), 14);
    assert.equal(tone(exported, 'onSunset'), 100);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

// The command line of the reference capture, as a pure function: the defaults, the set it asks for and the
// usage errors. Nothing here starts a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReferenceArgs } from './reference-options.mjs';

const URL_ARG = 'https://example.test/';

test('two positional arguments alone keep the legacy capture: no set', () => {
  assert.deepEqual(parseReferenceArgs([URL_ARG, 'out']), {
    url: URL_ARG,
    outDir: 'out',
    set: null,
  });
});

test('any option asks for the set, with the default widths, no blocks, no film and en-US', () => {
  const parsed = parseReferenceArgs([URL_ARG, 'out', '--blocks', '3']);
  assert.deepEqual(parsed.set, {
    widths: [1440, 1280, 1024, 768, 390],
    blocks: 3,
    film: null,
    locale: 'en-US',
  });
});

test('--widths, --locale and --blocks are read as given', () => {
  const parsed = parseReferenceArgs([
    URL_ARG,
    'out',
    '--widths',
    '1440,390',
    '--locale',
    'fr-FR',
  ]);
  assert.deepEqual(parsed.set, {
    widths: [1440, 390],
    blocks: null,
    film: null,
    locale: 'fr-FR',
  });
});

test('--film without a list films 1440 and 390; with a list, those widths', () => {
  assert.deepEqual(
    parseReferenceArgs([URL_ARG, 'out', '--film']).set.film,
    [1440, 390],
  );
  assert.deepEqual(
    parseReferenceArgs([URL_ARG, 'out', '--film', '1024']).set.film,
    [1024],
  );
});

test('--film takes no value when the next argument is another option or a positional', () => {
  const parsed = parseReferenceArgs([
    '--film',
    URL_ARG,
    'out',
    '--locale',
    'de-DE',
  ]);
  assert.equal(parsed.url, URL_ARG);
  assert.equal(parsed.outDir, 'out');
  assert.deepEqual(parsed.set.film, [1440, 390]);
  assert.equal(parsed.set.locale, 'de-DE');
});

test('usage errors name the option at fault', () => {
  const cases = [
    [[URL_ARG], /<url> and <outDir>/],
    [[URL_ARG, 'out', 'extra'], /unexpected argument/],
    [[URL_ARG, 'out', '--unknown'], /unknown option --unknown/],
    [[URL_ARG, 'out', '--widths'], /--widths/],
    [[URL_ARG, 'out', '--widths', '1440,abc'], /--widths/],
    [[URL_ARG, 'out', '--widths', '0'], /--widths/],
    [[URL_ARG, 'out', '--widths', '1440,1440'], /--widths/],
    [[URL_ARG, 'out', '--blocks', '-1'], /--blocks/],
    [[URL_ARG, 'out', '--blocks', 'two'], /--blocks/],
    [[URL_ARG, 'out', '--locale', 'not a tag'], /--locale/],
    [[URL_ARG, 'out', '--film', '0'], /--film/],
  ];
  for (const [argv, message] of cases)
    assert.throws(() => parseReferenceArgs(argv), message, argv.join(' '));
});

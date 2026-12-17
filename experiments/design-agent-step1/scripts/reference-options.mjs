// The command line of the reference capture: the URL and the output folder, then the options of the reference
// set. With none of the set's options, the capture is the legacy one (desktop and mobile only).
export const DEFAULT_WIDTHS = [1440, 1280, 1024, 768, 390];
export const DEFAULT_FILM_WIDTHS = [1440, 390];
export const DEFAULT_LOCALE = 'en-US';
// The largest width accepted: a viewport wider than this is not a page of the reference set.
const MAX_WIDTH = 5000;
const WIDTH_PATTERN = /^\d+$/;
const WIDTH_LIST_PATTERN = /^\d+(,\d+)*$/;
const LOCALE_PATTERN = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const SET_OPTIONS = new Set(['--widths', '--blocks', '--film', '--locale']);

export const USAGE =
  'usage: node scripts/capture-reference.mjs <url> <outDir> [--widths <list>] [--blocks <n>] [--film [<list>]] [--locale <tag>]';

// A list of widths, comma-separated: each a whole number of pixels, none listed twice.
function parseWidthList(value, option) {
  const widths = value.split(',').map((text) => {
    const width = Number(text);
    if (!WIDTH_PATTERN.test(text) || width < 1 || width > MAX_WIDTH)
      throw new Error(
        `${option}: each width must be a whole number of pixels from 1 to ${MAX_WIDTH}`,
      );
    return width;
  });
  if (new Set(widths).size !== widths.length)
    throw new Error(`${option}: a width is listed twice`);
  return widths;
}

function parseBlocks(value) {
  if (!WIDTH_PATTERN.test(value))
    throw new Error('--blocks must be a whole number of blocks, 0 or more');
  return Number(value);
}

function parseLocale(value) {
  if (!LOCALE_PATTERN.test(value))
    throw new Error('--locale must be a language tag such as en-US');
  return value;
}

// The options of the set from the raw values given on the command line.
function parseSetOptions(options) {
  return {
    widths:
      'widths' in options
        ? parseWidthList(options.widths, '--widths')
        : [...DEFAULT_WIDTHS],
    blocks: 'blocks' in options ? parseBlocks(options.blocks) : null,
    film:
      'film' in options
        ? options.film === ''
          ? [...DEFAULT_FILM_WIDTHS]
          : parseWidthList(options.film, '--film')
        : null,
    locale: 'locale' in options ? parseLocale(options.locale) : DEFAULT_LOCALE,
  };
}

// argv is the command line without node and the script: { url, outDir, set }, set being null when no option
// of the set is given. Throws an Error naming the option at fault.
export function parseReferenceArgs(argv) {
  const positional = [];
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    if (arg === '--film') {
      // The list of widths is optional: it is taken only when it is a list of numbers.
      const next = argv[index + 1];
      if (next !== undefined && WIDTH_LIST_PATTERN.test(next)) {
        options.film = next;
        index++;
      } else options.film = '';
      continue;
    }
    if (!SET_OPTIONS.has(arg)) throw new Error(`unknown option ${arg}`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--'))
      throw new Error(`${arg} needs a value`);
    options[arg.slice(2)] = value;
    index++;
  }
  if (positional.length < 2) throw new Error('expected <url> and <outDir>');
  if (positional.length > 2)
    throw new Error(`unexpected argument ${positional[2]}`);
  const [url, outDir] = positional;
  const set =
    Object.keys(options).length === 0 ? null : parseSetOptions(options);
  return { url, outDir, set };
}

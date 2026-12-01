// Deterministic checks of one run: the usage rules that the design agent is measured against.
// The rule ids are the ones the plugin's lint keeps (spec §6.4). Each rule is a pattern over the
// run's source files, with no parser, so a rule flags the layouts its pattern names and can miss
// others. Run: node scripts/check-run.mjs <runDir>. It writes <runDir>/check.json and exits 0
// whatever it finds: the findings are the measurement, not a gate.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_EXTENSIONS = new Set([
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.css',
  '.html',
]);
// Generated from the theme: its literal colours are the tokens themselves.
const GENERATED_FILES = new Set(['udixio.generated.css']);
const EXCERPT_LENGTH = 200;

// Module specifiers of UI libraries and icon sets that a Udixio run must not import.
const FOREIGN_MODULES = new Set([
  'antd',
  'framer-motion',
  'lucide-react',
  'motion/react',
  'react-icons',
]);
const FOREIGN_PREFIXES = [
  '@chakra-ui/',
  '@headlessui/',
  '@mui/',
  '@radix-ui/',
  'antd/',
  'framer-motion/',
  'motion/react/',
  'react-icons/',
];

const COLOR_LITERAL =
  /(?<![\w-])(?<!&)(?<!(?:href|src|id|name|to|key|aria-[\w-]+)\s*=\s*["'])(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])|(?:rgba?|hsla?|oklch)\()/gi;
const ARBITRARY_COLOR =
  /(?<!\w)(?:bg|text|border|fill|stroke|ring|outline|from|via|to)-\[(?:#|rgb|hsl|oklch|color:)/g;
const ARBITRARY_RADIUS = /(?<!\w)rounded(?:-[a-z]+)?-\[/g;
const ARBITRARY_SHADOW = /(?<!\w)shadow-\[/g;
const CSS_MOTION =
  /(?<![\w-])(?:transition|animation)(?:-[a-z-]+)?\s*:|@keyframes\b/g;
// A whitespace-delimited class token: transition with or without a suffix, and animate-,
// duration- and ease- only with a suffix. A bare transition counts only inside a class list.
const MOTION_TOKEN = /^(?:transition-\S+|(?:animate|duration|ease)-\S+)$/;
// Quoted strings on one line. The backtick is written \x60 so no template literal is needed.
const QUOTED = /(["'\x60])([^"'\x60\n]*)\1/g;
const CLASS_ATTRIBUTE = /(?<![\w-])(?:className|class)=(?=["'\x60{])/g;
const CLASS_CALL = /(?<![\w$.])(?:cn|clsx|cva)\(/g;
const VISUAL_STYLE_KEY =
  /(?<![\w$-])['"]?(?:color|background[\w-]*|border[\w-]*(?:color|radius)|box-?shadow|font-?family)['"]?\s*:/gi;
const NUMERIC_TIMING = /(?<![\w$])(?:timing|duration)\s*:\s*\d/g;
const MODULE_SPECIFIER =
  /(?<![\w$.])(?:from|import|require)\b\s*\(?\s*(['"])([^'"\n]+)\1/g;

// 1-based line of a character index.
function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function matchLines(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => lineOf(text, match.index));
}

// The range between the brackets opened at index open: start is the index after the opening
// bracket, end the index of the closing one. Null when they never close. Brackets inside string
// literals are counted too, so a string holding one can end a block early.
function balancedRange(text, open, openChar = '{', closeChar = '}') {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === openChar) depth++;
    else if (text[i] === closeChar && --depth === 0)
      return { start: open + 1, end: i };
  }
  return null;
}

// Lines where the pattern matches inside the {...} of a JSX attribute such as style={{...}}.
function attributeMatches(text, attribute, pattern) {
  const lines = [];
  const opening = new RegExp('(?<![\\w$-])' + attribute + '=\\{', 'g');
  for (const open of text.matchAll(opening)) {
    const braces = balancedRange(text, open.index + open[0].length - 1);
    if (!braces) continue;
    const body = text.slice(braces.start, braces.end);
    for (const hit of body.matchAll(pattern))
      lines.push(lineOf(text, braces.start + hit.index));
  }
  return lines;
}

// Character ranges that hold class names: the value of a className or class attribute, and the
// arguments of a cn(), clsx() or cva() call.
function classListRanges(text) {
  const ranges = [];
  for (const attribute of text.matchAll(CLASS_ATTRIBUTE)) {
    const value = attribute.index + attribute[0].length;
    if (text[value] === '{') {
      const braces = balancedRange(text, value);
      if (braces) ranges.push([braces.start, braces.end]);
    } else {
      const close = text.indexOf(text[value], value + 1);
      if (close !== -1) ranges.push([value + 1, close]);
    }
  }
  for (const call of text.matchAll(CLASS_CALL)) {
    const parens = balancedRange(
      text,
      call.index + call[0].length - 1,
      '(',
      ')',
    );
    if (parens) ranges.push([parens.start, parens.end]);
  }
  return ranges;
}

// Motion classes in quoted strings: a token that matches MOTION_TOKEN, and a bare transition
// only when the string is a class list.
function motionClassLines(text) {
  const classLists = classListRanges(text);
  const lines = [];
  for (const quoted of text.matchAll(QUOTED)) {
    const start = quoted.index + 1;
    const inClassList = classLists.some(
      ([from, to]) => start >= from && start < to,
    );
    for (const token of quoted[2].matchAll(/\S+/g)) {
      const isMotion =
        MOTION_TOKEN.test(token[0]) ||
        (inClassList && token[0] === 'transition');
      if (isMotion) lines.push(lineOf(text, start + token.index));
    }
  }
  return lines;
}

function isForeign(specifier) {
  return (
    FOREIGN_MODULES.has(specifier) ||
    FOREIGN_PREFIXES.some((prefix) => specifier.startsWith(prefix))
  );
}

function foreignImportLines(text) {
  return [...text.matchAll(MODULE_SPECIFIER)]
    .filter((match) => isForeign(match[2]))
    .map((match) => lineOf(text, match.index));
}

function leadingSpaces(line) {
  return line.length - line.trimStart().length;
}

// Index of the nearest earlier non-blank line indented less than the one at index, or -1.
function parentLine(lines, index) {
  const indent = leadingSpaces(lines[index]);
  for (let j = index - 1; j >= 0; j--)
    if (lines[j].trim() !== '' && leadingSpaces(lines[j]) < indent) return j;
  return -1;
}

// The opening tag that starts at index start, up to the '>' that closes it. A '>' closes the tag
// only outside braces and quotes, and not when it is the '>' of an arrow function.
function openingTag(text, start) {
  let depth = 0;
  let quote = null;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === '\x60') {
      quote = char;
    } else if (char === '{') {
      depth++;
    } else if (char === '}') {
      depth--;
    } else if (char === '>' && depth === 0 && text[i - 1] !== '=') {
      return text.slice(start, i + 1);
    }
  }
  return text.slice(start);
}

// The variant of the Button whose tag starts at index start: its literal value, 'filled' when none
// is given (the default), or undefined when the variant is an expression this check cannot read.
function buttonVariant(text, start) {
  const tag = openingTag(text, start);
  const literal = tag.match(
    /(?<![\w-])variant\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*"([^"]*)"\s*\}|\{\s*'([^']*)'\s*\})/,
  );
  if (literal) return literal[1] ?? literal[2] ?? literal[3] ?? literal[4];
  if (/(?<![\w-])variant\s*=/.test(tag)) return undefined;
  return 'filled';
}

// A text Button that sits beside a filled one (or a Button with no variant) under the same parent.
// Advisory: the finding is on the text Button.
function textButtonLines(text) {
  const lines = text.split('\n');
  const siblings = new Map();
  for (const opening of text.matchAll(/<Button\b/g)) {
    const variant = buttonVariant(text, opening.index);
    if (variant === undefined) continue;
    const index = lineOf(text, opening.index) - 1;
    const parent = parentLine(lines, index);
    if (!siblings.has(parent)) siblings.set(parent, []);
    siblings.get(parent).push({ line: index + 1, variant });
  }
  const flagged = [];
  for (const group of siblings.values()) {
    if (!group.some((button) => button.variant === 'filled')) continue;
    for (const button of group)
      if (button.variant === 'text') flagged.push(button.line);
  }
  return flagged;
}

// Each rule returns the 1-based lines where it finds a violation.
const RULES = [
  { id: 'literal-color', lines: (text) => matchLines(text, COLOR_LITERAL) },
  { id: 'arbitrary-color', lines: (text) => matchLines(text, ARBITRARY_COLOR) },
  {
    id: 'arbitrary-radius',
    lines: (text) => matchLines(text, ARBITRARY_RADIUS),
  },
  {
    id: 'arbitrary-shadow',
    lines: (text) => matchLines(text, ARBITRARY_SHADOW),
  },
  {
    id: 'inline-style-visual',
    lines: (text) => attributeMatches(text, 'style', VISUAL_STYLE_KEY),
  },
  {
    id: 'raw-transition',
    lines: (text) => [
      ...matchLines(text, CSS_MOTION),
      ...motionClassLines(text),
    ],
  },
  {
    id: 'numeric-motion-timing',
    lines: (text) => attributeMatches(text, 'motion', NUMERIC_TIMING),
  },
  { id: 'foreign-ui-lib', lines: foreignImportLines },
  { id: 'text-button-as-secondary', lines: textButtonLines },
];

export const RULE_IDS = RULES.map((rule) => rule.id);

async function sourceNames(srcDir) {
  let names;
  try {
    names = await readdir(srcDir, { recursive: true });
  } catch (error) {
    throw new Error(`no src/ directory in the run: ${srcDir}`, {
      cause: error,
    });
  }
  return names
    .filter(
      (name) =>
        SOURCE_EXTENSIONS.has(extname(name)) &&
        !GENERATED_FILES.has(basename(name)),
    )
    .sort();
}

// Every finding of the run's src/ files, sorted by file and line. Each rule reports a line once.
export async function checkRun(runDir) {
  const srcDir = join(runDir, 'src');
  const findings = [];
  for (const name of await sourceNames(srcDir)) {
    const text = await readFile(join(srcDir, name), 'utf8');
    const sourceLines = text.split('\n');
    for (const rule of RULES) {
      for (const line of new Set(rule.lines(text))) {
        findings.push({
          rule: rule.id,
          file: `src/${name}`,
          line,
          excerpt: sourceLines[line - 1].trim().slice(0, EXCERPT_LENGTH),
        });
      }
    }
  }
  return findings.sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
  );
}

async function main() {
  const runDir = process.argv[2];
  if (!runDir) {
    console.error('usage: node scripts/check-run.mjs <runDir>');
    process.exit(2);
  }
  const root = resolve(runDir);
  const findings = await checkRun(root);
  await writeFile(
    join(root, 'check.json'),
    `${JSON.stringify(findings, null, 2)}\n`,
  );
  for (const id of RULE_IDS)
    console.log(
      `${id}: ${findings.filter((finding) => finding.rule === id).length}`,
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

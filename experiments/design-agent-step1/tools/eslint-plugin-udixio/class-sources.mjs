/*
 * Where the class strings of a React file are, shared by every rule.
 *
 * A class string is a string (or a template quasi) found in:
 * - a class attribute of a JSX element (`className`, `class`, `fooClassName`, `classNames`), in whatever
 *   expression it holds: a literal, a template literal, a conditional, `cn()` / `clsx()` arguments, an
 *   array, an object (its keys are the classes), and the strings bound to an identifier it uses
 *   (`const base = '...'`, a variants map);
 * - the arguments of a class helper call anywhere in the file (`cn()`, `clsx()`, `cva()`, ...).
 *
 * Strings used only to decide a branch (the operands of a comparison, the test of a conditional)
 * are not class strings.
 */

export const CLASS_ATTRIBUTE = /^(?:class|classNames?|[A-Za-z]+ClassName)$/;
export const CLASS_HELPERS = new Set([
  'cn',
  'clsx',
  'classNames',
  'classnames',
  'cx',
  'twMerge',
  'twJoin',
  'cva',
  'tv',
]);
export const CLASS_TOKEN = /[^\s"'`]+/g;
const COMPARISON = new Set(['==', '===', '!=', '!==', 'in', 'instanceof']);

export function visit(node, callback) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string') callback(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue;
    if (Array.isArray(value)) {
      for (const child of value) visit(child, callback);
    } else if (value && typeof value === 'object') {
      visit(value, callback);
    }
  }
}

export function isClassAttribute(attribute) {
  return (
    attribute.type === 'JSXAttribute' &&
    attribute.name.type === 'JSXIdentifier' &&
    (attribute.name.name === 'className' ||
      CLASS_ATTRIBUTE.test(attribute.name.name))
  );
}

function calleeName(call) {
  const callee = call.callee;
  if (callee.type === 'Identifier') return callee.name;
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier'
  ) {
    return callee.property.name;
  }
  return null;
}

/** The identifiers bound to an initialiser in the file, by name. */
function collectBindings(program) {
  const bindings = new Map();
  visit(program, (node) => {
    if (
      node.type !== 'VariableDeclarator' ||
      node.id?.type !== 'Identifier' ||
      !node.init
    )
      return;
    bindings.set(node.id.name, [
      ...(bindings.get(node.id.name) ?? []),
      node.init,
    ]);
  });
  return bindings;
}

/** The [start, end) range of the text of a string literal or a template quasi, without its delimiters. */
function innerRange(node, source) {
  const [start, end] = node.range;
  if (node.type === 'TemplateElement') {
    return [start + 1, end - (source.slice(end - 2, end) === '${' ? 2 : 1)];
  }
  return [start + 1, end - 1];
}

/** Collect the class string ranges of an expression into `ranges` (a Map keyed by start). */
function collectFromExpression(expression, context) {
  const { bindings, source, ranges, seen } = context;
  const walk = (node, parent) => {
    if (!node || typeof node !== 'object') return;
    switch (node.type) {
      case 'Literal':
        if (typeof node.value === 'string') {
          const range = innerRange(node, source);
          ranges.set(range[0], range);
        }
        return;
      case 'TemplateElement': {
        const range = innerRange(node, source);
        ranges.set(range[0], range);
        return;
      }
      case 'Identifier': {
        if (
          parent?.type === 'Property' &&
          parent.key === node &&
          !parent.computed
        )
          return;
        if (seen.has(node.name)) return;
        seen.add(node.name);
        for (const init of bindings.get(node.name) ?? []) walk(init, null);
        return;
      }
      case 'BinaryExpression':
        if (COMPARISON.has(node.operator)) return;
        break;
      case 'ConditionalExpression':
        walk(node.consequent, node);
        walk(node.alternate, node);
        return;
      case 'LogicalExpression':
        if (node.operator === '&&') {
          walk(node.right, node);
          return;
        }
        break;
      case 'MemberExpression':
        walk(node.object, node);
        if (node.computed) walk(node.property, node);
        return;
      default:
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent' || key === 'loc' || key === 'range') continue;
      if (Array.isArray(value)) for (const child of value) walk(child, node);
      else if (
        value &&
        typeof value === 'object' &&
        typeof value.type === 'string'
      )
        walk(value, node);
    }
  };
  walk(expression, null);
}

function attributeExpression(attribute) {
  const value = attribute.value;
  if (!value) return null;
  return value.type === 'JSXExpressionContainer' ? value.expression : value;
}

const cache = new WeakMap();

/** The class strings of a file as [start, end) ranges in its text, each once. */
export function classStringRanges(sourceCode) {
  if (cache.has(sourceCode.ast)) return cache.get(sourceCode.ast);
  const program = sourceCode.ast;
  const context = {
    bindings: collectBindings(program),
    source: sourceCode.text,
    ranges: new Map(),
    seen: new Set(),
  };
  visit(program, (node) => {
    if (node.type === 'JSXAttribute' && isClassAttribute(node)) {
      const expression = attributeExpression(node);
      if (expression) {
        context.seen = new Set();
        collectFromExpression(expression, context);
      }
    } else if (
      node.type === 'CallExpression' &&
      CLASS_HELPERS.has(calleeName(node))
    ) {
      for (const argument of node.arguments) {
        context.seen = new Set();
        collectFromExpression(argument, context);
      }
    }
  });
  const ranges = [...context.ranges.values()].sort((a, b) => a[0] - b[0]);
  cache.set(sourceCode.ast, ranges);
  return ranges;
}

/** The class tokens of the class attributes of one JSX element (its opening element). */
export function elementClassTokens(opening, sourceCode) {
  const context = {
    bindings: collectBindings(sourceCode.ast),
    source: sourceCode.text,
    ranges: new Map(),
    seen: new Set(),
  };
  for (const attribute of opening.attributes) {
    if (!isClassAttribute(attribute)) continue;
    const expression = attributeExpression(attribute);
    if (expression) collectFromExpression(expression, context);
  }
  const tokens = [];
  for (const [start, end] of context.ranges.values()) {
    for (const match of sourceCode.text.slice(start, end).matchAll(CLASS_TOKEN))
      tokens.push(match[0]);
  }
  return tokens;
}

/** Split a class token at its variant separators, outside brackets: `md:hover:bg-x` -> [md, hover, bg-x]. */
export function splitVariants(token) {
  const parts = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < token.length; index += 1) {
    if (token[index] === '[' || token[index] === '(') depth += 1;
    else if (token[index] === ']' || token[index] === ')')
      depth = Math.max(0, depth - 1);
    else if (token[index] === ':' && depth === 0) {
      parts.push(token.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(token.slice(start));
  return parts;
}

/** The utility of a token: its last segment, without the important marker or the negative sign. */
export function utilityOf(token) {
  return splitVariants(token)
    .at(-1)
    .replace(/^!+/, '')
    .replace(/!+$/, '')
    .replace(/^-/, '');
}

/** Call `callback(token, start, end)` for every class token of the file, with its text offsets. */
export function forEachClassToken(sourceCode, callback) {
  for (const [start, end] of classStringRanges(sourceCode)) {
    for (const match of sourceCode.text
      .slice(start, end)
      .matchAll(CLASS_TOKEN)) {
      const tokenStart = start + match.index;
      callback(match[0], tokenStart, tokenStart + match[0].length);
    }
  }
}

export function reportRange(context, start, end, messageId, data) {
  const { sourceCode } = context;
  context.report({
    loc: {
      start: sourceCode.getLocFromIndex(start),
      end: sourceCode.getLocFromIndex(end),
    },
    messageId,
    data,
  });
}

import ts from 'typescript';
import { CLASS_TOKEN } from './tailwind-class';
import {
  LineIndex,
  type ClassToken,
  type ElementStyle,
  type Extraction,
  type Extractor,
  type LintElement,
} from './model';

/** The attributes that hold classes: `className`, `class`, `classNames` and `fooClassName`. */
const CLASS_ATTRIBUTE = /^(?:class|classNames?|[A-Za-z]+ClassName)$/;
/** The helpers whose arguments are class strings, called anywhere in a file. */
const CLASS_HELPERS: ReadonlySet<string> = new Set([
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
const COMPARISONS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.InKeyword,
  ts.SyntaxKind.InstanceOfKeyword,
]);
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);

/** The [start, end) range of the text of a string or of a piece of template, without its delimiters. */
type TextRange = readonly [start: number, end: number];

function scriptKindOf(path: string): ts.ScriptKind {
  if (path.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (path.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (path.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

/**
 * The one file of a TypeScript program, read from the text given. The program holds this file alone (no library, no
 * module resolution), so its syntax errors and its checker are the file's own.
 */
function programOf(
  path: string,
  text: string,
): { program: ts.Program; sourceFile: ts.SourceFile } {
  const sourceFile = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKindOf(path),
  );
  const host: ts.CompilerHost = {
    getSourceFile: (name) => (name === path ? sourceFile : undefined),
    getDefaultLibFileName: () => 'lib.d.ts',
    writeFile: () => undefined,
    getCurrentDirectory: () => '/',
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (name) => name === path,
    readFile: () => undefined,
  };
  const program = ts.createProgram({
    rootNames: [path],
    options: {
      allowJs: true,
      jsx: ts.JsxEmit.Preserve,
      noEmit: true,
      noLib: true,
      noResolve: true,
    },
    host,
  });
  return { program, sourceFile };
}

/** The first syntax error of the file: the parser recovers from it, but a file that does not parse is not linted. */
function syntaxError(
  program: ts.Program,
  sourceFile: ts.SourceFile,
  index: LineIndex,
): { line: number; message: string } | null {
  for (const diagnostic of program.getSyntacticDiagnostics(sourceFile)) {
    if (diagnostic.start === undefined) continue;
    return {
      line: index.positionAt(diagnostic.start).line,
      message: ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '),
    };
  }
  return null;
}

/** Whether a file is an Angular component with an inline template: the lint reads no template but JSX yet. */
function hasAngularInlineTemplate(sourceFile: ts.SourceFile): boolean {
  let found = false;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (
      ts.isDecorator(node) &&
      ts.isCallExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'Component'
    ) {
      const [options] = node.expression.arguments;
      found =
        options !== undefined &&
        ts.isObjectLiteralExpression(options) &&
        options.properties.some(
          (property) =>
            ts.isPropertyAssignment(property) &&
            ts.isIdentifier(property.name) &&
            property.name.text === 'template',
        );
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function calleeName(call: ts.CallExpression): string | null {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.name))
    return callee.name.text;
  return null;
}

/** The initialisers of the variables a symbol is: the values its name holds, as the scope of the reference gives them. */
function initializersOf(symbol: ts.Symbol | undefined): ts.Expression[] {
  return (symbol?.declarations ?? []).flatMap((declaration) =>
    ts.isVariableDeclaration(declaration) &&
    declaration.initializer !== undefined
      ? [declaration.initializer]
      : [],
  );
}

/** The range of the text of a string literal or of a piece of template, without its delimiters. */
function innerRange(node: ts.Node, sourceFile: ts.SourceFile): TextRange {
  const start = node.getStart(sourceFile);
  const end = node.getEnd();
  // A piece of template ends with `${` when an expression follows, and with a backtick when it is the last one.
  const closing = sourceFile.text.slice(end - 2, end) === '${' ? 2 : 1;
  return ts.isStringLiteral(node)
    ? [start + 1, end - 1]
    : [start + 1, end - closing];
}

/**
 * Where the class strings of a file are: a string (or a piece of template) found in a class attribute of an element,
 * in whatever expression it holds (a literal, a template, a conditional, `cn()` arguments, an array, an object whose
 * keys are the classes, and the strings bound to an identifier it uses), or in the arguments of a class helper call
 * anywhere in the file. Strings used only to decide a branch (the operands of a comparison, the test of a conditional)
 * are not class strings.
 */
class ClassStrings {
  constructor(
    private readonly sourceFile: ts.SourceFile,
    private readonly checker: ts.TypeChecker,
  ) {}

  /** The ranges of the class strings of an expression, by start offset. */
  collect(expression: ts.Node, ranges: Map<number, TextRange>): void {
    const seen = new Set<ts.Symbol>();
    const walkSymbol = (symbol: ts.Symbol | undefined): void => {
      if (symbol === undefined || seen.has(symbol)) return;
      seen.add(symbol);
      for (const initializer of initializersOf(symbol)) walk(initializer);
    };
    const walk = (node: ts.Node): void => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node)
      ) {
        const range = innerRange(node, this.sourceFile);
        ranges.set(range[0], range);
        return;
      }
      if (
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)
      ) {
        const range = innerRange(node, this.sourceFile);
        ranges.set(range[0], range);
        return;
      }
      if (ts.isIdentifier(node)) {
        walkSymbol(this.checker.getSymbolAtLocation(node));
        return;
      }
      if (ts.isShorthandPropertyAssignment(node)) {
        // The name of a shorthand is a key: its value is the variable of the same name, in the scope of the reference.
        walkSymbol(this.checker.getShorthandAssignmentValueSymbol(node));
        return;
      }
      if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) {
        // The key of an object is a name, not a reference: only its value is walked.
        walk(node.initializer);
        return;
      }
      if (ts.isJsxAttribute(node)) {
        if (node.initializer !== undefined) walk(node.initializer);
        return;
      }
      if (isJsxElementLike(node)) {
        walk(node.attributes);
        return;
      }
      if (ts.isJsxClosingElement(node)) return;
      if (ts.isBinaryExpression(node)) {
        const operator = node.operatorToken.kind;
        if (COMPARISONS.has(operator)) return;
        if (operator === ts.SyntaxKind.AmpersandAmpersandToken) {
          walk(node.right);
          return;
        }
      }
      if (ts.isConditionalExpression(node)) {
        walk(node.whenTrue);
        walk(node.whenFalse);
        return;
      }
      if (ts.isPropertyAccessExpression(node)) {
        walk(node.expression);
        return;
      }
      if (ts.isElementAccessExpression(node)) {
        walk(node.expression);
        walk(node.argumentExpression);
        return;
      }
      if (ts.isCallExpression(node)) {
        // Only the arguments of a class helper are class strings: nothing is read in the arguments or the result of any other call.
        if (CLASS_HELPERS.has(calleeName(node) ?? ''))
          for (const argument of node.arguments) walk(argument);
        return;
      }
      ts.forEachChild(node, walk);
    };
    walk(expression);
  }

  /** The ranges of every class string of the file. */
  all(): TextRange[] {
    const ranges = new Map<number, TextRange>();
    const visit = (node: ts.Node): void => {
      if (isJsxElementLike(node)) {
        for (const attribute of node.attributes.properties) {
          const value = classAttributeValue(attribute);
          if (value !== null) this.collect(value, ranges);
        }
      } else if (
        ts.isCallExpression(node) &&
        CLASS_HELPERS.has(calleeName(node) ?? '')
      ) {
        for (const argument of node.arguments) this.collect(argument, ranges);
      }
      ts.forEachChild(node, visit);
    };
    visit(this.sourceFile);
    return [...ranges.values()].sort((a, b) => a[0] - b[0]);
  }
}

type JsxElementLike = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function isJsxElementLike(node: ts.Node): node is JsxElementLike {
  return ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);
}

function attributeName(attribute: ts.JsxAttributeLike): string | null {
  if (!ts.isJsxAttribute(attribute)) return null;
  return ts.isIdentifier(attribute.name) ? attribute.name.text : null;
}

/** The expression a class attribute holds (its string, or the content of its braces), or null for any other attribute. */
function classAttributeValue(attribute: ts.JsxAttributeLike): ts.Node | null {
  const name = attributeName(attribute);
  if (name === null || !CLASS_ATTRIBUTE.test(name)) return null;
  return attributeValue(attribute as ts.JsxAttribute);
}

function attributeValue(attribute: ts.JsxAttribute): ts.Node | null {
  const { initializer } = attribute;
  if (initializer === undefined) return null;
  if (ts.isJsxExpression(initializer)) return initializer.expression ?? null;
  return initializer;
}

function tagNameOf(element: JsxElementLike): string {
  return element.tagName.getText();
}

function propertyKeyName(name: ts.PropertyName): string | null {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  if (ts.isNumericLiteral(name)) return name.text;
  return null;
}

/** The inline style of an element: the property names of an object literal, dynamic for any other expression. */
function styleOf(element: JsxElementLike): ElementStyle | null {
  for (const attribute of element.attributes.properties) {
    if (attributeName(attribute) !== 'style') continue;
    const { initializer } = attribute as ts.JsxAttribute;
    const value =
      initializer !== undefined && ts.isJsxExpression(initializer)
        ? initializer.expression
        : undefined;
    if (value === undefined) return { properties: [], dynamic: false };
    if (!ts.isObjectLiteralExpression(value))
      return { properties: [], dynamic: true };
    const properties: string[] = [];
    let dynamic = false;
    for (const property of value.properties) {
      const key =
        ts.isPropertyAssignment(property) ||
        ts.isShorthandPropertyAssignment(property)
          ? propertyKeyName(property.name)
          : null;
      if (key === null) dynamic = true;
      else properties.push(key);
    }
    return { properties, dynamic };
  }
  return null;
}

function attributesOf(element: JsxElementLike): Map<string, string | null> {
  const attributes = new Map<string, string | null>();
  for (const attribute of element.attributes.properties) {
    const name = ts.isJsxAttribute(attribute) ? attribute.name.getText() : null;
    if (name === null) continue;
    const { initializer } = attribute as ts.JsxAttribute;
    attributes.set(
      name,
      initializer !== undefined && ts.isStringLiteral(initializer)
        ? initializer.text
        : null,
    );
  }
  return attributes;
}

function textOf(element: JsxElementLike): string {
  const parent = element.parent;
  if (!ts.isJsxElement(parent)) return '';
  return parent.children
    .filter(ts.isJsxText)
    .map((child) => child.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(
  ranges: Iterable<TextRange>,
  text: string,
  index: LineIndex,
): ClassToken[] {
  const tokens: ClassToken[] = [];
  for (const [start, end] of ranges) {
    for (const match of text.slice(start, end).matchAll(CLASS_TOKEN)) {
      tokens.push({
        text: match[0],
        position: index.positionAt(start + match.index),
      });
    }
  }
  return tokens;
}

/**
 * The extractor of React: the JSX of `.tsx`, `.jsx` and the scripts that hold it, read with the TypeScript compiler.
 * An Angular component with an inline template is not read (no framework but React is yet): it resolves as unsupported.
 */
export const reactExtractor: Extractor = {
  extensions: SOURCE_EXTENSIONS,
  extract(path, text): Extraction {
    const index = new LineIndex(text);
    const { program, sourceFile } = programOf(path, text);
    const failure = syntaxError(program, sourceFile, index);
    if (failure !== null) return { status: 'error', ...failure };
    if (hasAngularInlineTemplate(sourceFile))
      return { status: 'unsupported', framework: 'angular' };

    const classStrings = new ClassStrings(sourceFile, program.getTypeChecker());
    const elements: LintElement[] = [];
    const visit = (node: ts.Node): void => {
      if (isJsxElementLike(node)) {
        const ranges = new Map<number, TextRange>();
        for (const attribute of node.attributes.properties) {
          const value = classAttributeValue(attribute);
          if (value !== null) classStrings.collect(value, ranges);
        }
        elements.push({
          name: tagNameOf(node),
          position: index.positionAt(node.tagName.getStart(sourceFile)),
          attributes: attributesOf(node),
          classTokens: tokensOf(ranges.values(), text, index),
          style: styleOf(node),
          text: textOf(node),
        });
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);

    return {
      status: 'ok',
      file: {
        path,
        elements,
        classTokens: tokensOf(classStrings.all(), text, index),
      },
    };
  },
};

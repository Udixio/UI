// The top level of a TypeScript or built module, read without a program: the statements a bundler may keep for an effect.
// G1 of spec §7.6 and K4 of the plan of group T refuse what is not data, and the list of `sideEffects` must match it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const PURE_MARK = /\/\*\s*[@#]__PURE__\s*\*\//;
const PURE_CONSTRUCTORS = new Set(['Map', 'Set', 'WeakMap', 'WeakSet']);
const LITERAL_KINDS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NumericLiteral,
  ts.SyntaxKind.BigIntLiteral,
  ts.SyntaxKind.TrueKeyword,
  ts.SyntaxKind.FalseKeyword,
  ts.SyntaxKind.NullKeyword,
  ts.SyntaxKind.RegularExpressionLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
]);
const ARITHMETIC_OPERATORS = new Set([
  ts.SyntaxKind.PlusToken,
  ts.SyntaxKind.MinusToken,
  ts.SyntaxKind.AsteriskToken,
  ts.SyntaxKind.SlashToken,
  ts.SyntaxKind.PercentToken,
  ts.SyntaxKind.AsteriskAsteriskToken,
]);

/**
 * The expression under the wrappers that have no runtime effect of their own: parentheses, `as`, `satisfies`, `!` and type assertions.
 * @param {ts.Expression} node - The expression as written.
 * @returns {ts.Expression} The expression it wraps.
 */
function unwrap(node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

/**
 * Whether the trivia before a node holds a `/* @__PURE__ *\/` mark. The mark sits between the end of the previous token and the
 * node itself, so `const a = /* @__PURE__ *\/ f();` is read from the text after `=`.
 * @param {ts.Node} node - The node the mark is about.
 * @param {ts.SourceFile} sf - The file the node belongs to.
 * @returns {boolean} True when the mark is there.
 */
function hasPureMark(node, sf) {
  return PURE_MARK.test(sf.text.slice(node.getFullStart(), node.getStart(sf)));
}

/**
 * Whether a node is a numeric value built from number literals by arithmetic (`1 / 30`, `-1`).
 * @param {ts.Expression} node - The expression to read.
 * @returns {boolean} True when it is such a value.
 */
function isNumeric(node) {
  const expression = unwrap(node);
  if (ts.isNumericLiteral(expression)) return true;
  if (ts.isPrefixUnaryExpression(expression)) {
    return isSign(expression.operator) && isNumeric(expression.operand);
  }
  if (ts.isBinaryExpression(expression)) {
    return (
      ARITHMETIC_OPERATORS.has(expression.operatorToken.kind) &&
      isNumeric(expression.left) &&
      isNumeric(expression.right)
    );
  }
  return false;
}

/**
 * @param {ts.SyntaxKind} operator - The operator of a prefix unary expression.
 * @returns {boolean} True for `-` and `+`.
 */
function isSign(operator) {
  return (
    operator === ts.SyntaxKind.MinusToken ||
    operator === ts.SyntaxKind.PlusToken
  );
}

/**
 * Whether a name is not computed: an identifier, a string or a number.
 * @param {ts.PropertyName} name - The name of a member.
 * @returns {boolean} True when the name is evaluated without running code.
 */
function isStaticName(name) {
  return !ts.isComputedPropertyName(name);
}

/**
 * Whether a member of a class does nothing when the class is declared: no computed name, no decorator, no static block, and a
 * static initializer that is itself data.
 * @param {ts.ClassElement} member - The member.
 * @param {ts.SourceFile} sf - The file of the class.
 * @returns {boolean} True when declaring the class runs nothing of the member.
 */
function isAcceptedClassMember(member, sf) {
  if (ts.canHaveDecorators(member) && ts.getDecorators(member)?.length) {
    return false;
  }
  if (member.name && !isStaticName(member.name)) return false;
  if (ts.isClassStaticBlockDeclaration(member)) return false;
  if (
    ts.isPropertyDeclaration(member) &&
    isStatic(member) &&
    member.initializer
  ) {
    return isAcceptedValue(member.initializer, sf);
  }
  return true;
}

/**
 * @param {ts.ClassElement} member - The member of a class.
 * @returns {boolean} True for a `static` member.
 */
function isStatic(member) {
  return Boolean(
    member.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword,
    ),
  );
}

/**
 * Whether a class declaration or expression runs nothing when it is declared: its `extends` clause is data, and so are its
 * static initializers.
 * @param {ts.ClassLikeDeclaration} node - The class.
 * @param {ts.SourceFile} sf - The file of the class.
 * @returns {boolean} True when declaring it runs nothing.
 */
function isAcceptedClass(node, sf) {
  if (ts.canHaveDecorators(node) && ts.getDecorators(node)?.length)
    return false;
  const extendsClauses = (node.heritageClauses ?? []).filter(
    (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword,
  );
  const extendsAccepted = extendsClauses.every((clause) =>
    clause.types.every((type) => isAcceptedValue(type.expression, sf)),
  );
  return (
    extendsAccepted &&
    node.members.every((member) => isAcceptedClassMember(member, sf))
  );
}

/**
 * Whether a member of an object literal is data: a named property whose value is accepted, a shorthand, a method or an accessor.
 * @param {ts.ObjectLiteralElementLike} member - The member.
 * @param {ts.SourceFile} sf - The file of the literal.
 * @returns {boolean} True when the member runs nothing.
 */
function isAcceptedObjectMember(member, sf) {
  if (ts.isSpreadAssignment(member)) return false;
  if (!isStaticName(member.name)) return false;
  if (ts.isPropertyAssignment(member))
    return isAcceptedValue(member.initializer, sf);
  return (
    ts.isShorthandPropertyAssignment(member) ||
    ts.isMethodDeclaration(member) ||
    ts.isGetAccessorDeclaration(member) ||
    ts.isSetAccessorDeclaration(member)
  );
}

/**
 * Whether a callee is a named function or a constructor: an identifier, or a property access chain of identifiers such as `Symbol.for`.
 * A function or an arrow written in place, or any other expression, is not named, so a mark on its call does not count.
 * @param {ts.Expression} expression - The callee as written.
 * @returns {boolean} True when the callee is named.
 */
function isNamedCallee(expression) {
  const callee = unwrap(expression);
  if (ts.isIdentifier(callee)) return true;
  return (
    ts.isPropertyAccessExpression(callee) && isNamedCallee(callee.expression)
  );
}

/**
 * Whether a call or a `new` runs nothing: `new Map()`, `new Set()`, `new WeakMap()` and `new WeakSet()` with no argument, or a call
 * or `new` marked `@__PURE__` whose callee is named and whose arguments are accepted values (an argument runs when the call does).
 * @param {ts.CallExpression | ts.NewExpression} node - The call as written.
 * @param {ts.SourceFile} sf - The file of the call.
 * @returns {boolean} True when the call is free of effects.
 */
function isAcceptedCall(node, sf) {
  const call = unwrap(node);
  if (
    ts.isNewExpression(call) &&
    !call.arguments?.length &&
    ts.isIdentifier(call.expression) &&
    PURE_CONSTRUCTORS.has(call.expression.text)
  ) {
    return true;
  }
  if (!hasPureMark(node, sf) && !hasPureMark(call, sf)) return false;
  if (!isNamedCallee(call.expression)) return false;
  return (call.arguments ?? []).every((argument) =>
    isAcceptedValue(argument, sf),
  );
}

/**
 * Whether an expression is a value that runs nothing: a literal, a name, a function, a class, an array or an object of those,
 * arithmetic on number literals, and a marked call.
 * @param {ts.Expression} node - The expression as written.
 * @param {ts.SourceFile} sf - The file of the expression.
 * @returns {boolean} True when evaluating it runs nothing.
 */
function isAcceptedValue(node, sf) {
  const expression = unwrap(node);
  if (LITERAL_KINDS.has(expression.kind)) return true;
  if (ts.isPrefixUnaryExpression(expression)) {
    const operand = unwrap(expression.operand);
    if (expression.operator === ts.SyntaxKind.ExclamationToken) {
      return LITERAL_KINDS.has(operand.kind);
    }
    return (
      isSign(expression.operator) &&
      (LITERAL_KINDS.has(operand.kind) || isNumeric(operand))
    );
  }
  if (ts.isBinaryExpression(expression)) return isNumeric(expression);
  if (ts.isIdentifier(expression)) return true;
  if (ts.isArrowFunction(expression) || ts.isFunctionExpression(expression))
    return true;
  if (ts.isClassExpression(expression)) return isAcceptedClass(expression, sf);
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.every(
      (element) =>
        !ts.isSpreadElement(element) &&
        !ts.isOmittedExpression(element) &&
        isAcceptedValue(element, sf),
    );
  }
  if (ts.isObjectLiteralExpression(expression)) {
    return expression.properties.every((member) =>
      isAcceptedObjectMember(member, sf),
    );
  }
  if (ts.isCallExpression(expression) || ts.isNewExpression(expression)) {
    return isAcceptedCall(node, sf);
  }
  return false;
}

/**
 * @param {ts.Statement} node - A statement of a module.
 * @returns {boolean} True for the `declare` modifier, which emits nothing.
 */
function isDeclare(node) {
  return Boolean(
    node.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword,
    ),
  );
}

/**
 * Whether a top-level statement is free of effects when the module is evaluated.
 * @param {ts.Statement} node - The statement.
 * @param {ts.SourceFile} sf - The file of the statement.
 * @returns {boolean} True when the statement runs nothing.
 */
function isAcceptedStatement(node, sf) {
  if (isDeclare(node)) return true;
  if (
    ts.isImportDeclaration(node) ||
    ts.isExportDeclaration(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isTypeAliasDeclaration(node)
  ) {
    return true;
  }
  if (ts.isClassDeclaration(node)) return isAcceptedClass(node, sf);
  if (ts.isExportAssignment(node)) {
    return !node.isExportEquals && isAcceptedValue(node.expression, sf);
  }
  if (ts.isVariableStatement(node)) {
    // var, let and const alike: the value decides. A using declaration disposes its value when the module ends.
    if (node.declarationList.flags & ts.NodeFlags.Using) return false;
    return node.declarationList.declarations.every(
      (declaration) =>
        ts.isIdentifier(declaration.name) &&
        (!declaration.initializer ||
          isAcceptedValue(declaration.initializer, sf)),
    );
  }
  return false;
}

/**
 * Whether a top-level statement is a directive such as `"use strict";`, which runs nothing.
 * @param {ts.Statement} statement - The statement.
 * @returns {boolean} True for a string literal evaluated on its own.
 */
function isDirective(statement) {
  return (
    ts.isExpressionStatement(statement) &&
    ts.isStringLiteral(statement.expression)
  );
}

/**
 * The number of statements that open a module with directives, before the first statement that is not one.
 * @param {ts.Statement[]} statements - The top-level statements of the module.
 * @returns {number} The length of the directive prologue.
 */
function directivePrologueLength(statements) {
  const first = statements.findIndex((statement) => !isDirective(statement));
  return first === -1 ? statements.length : first;
}

/**
 * The top-level statements of a module that may run code when it is evaluated, as G1 refuses them.
 * @param {string} code - The source of the module, TypeScript or built JavaScript.
 * @param {string} fileName - The name of the module, whose extension sets how it is parsed.
 * @returns {{ line: number, text: string }[]} The refused statements, with their line (1-based) and their text.
 */
export function topLevelEffects(code, fileName) {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true);
  const prologue = directivePrologueLength(sf.statements);
  return sf.statements
    .filter(
      (statement, index) =>
        index >= prologue && !isAcceptedStatement(statement, sf),
    )
    .map((statement) => ({
      line: sf.getLineAndCharacterOfPosition(statement.getStart(sf)).line + 1,
      text: statement.getText(sf),
    }));
}

/**
 * Every TypeScript module of `src` that the package ships: not a spec, not a declaration file, not under `test-utils`.
 * @param {string} srcDir - The `src` folder of the package.
 * @returns {string[]} The modules, as paths relative to `src`, with `/` separators, sorted.
 */
export function sourceModules(srcDir) {
  return readdirSync(srcDir, { recursive: true })
    .map((entry) => entry.split(sep).join('/'))
    .filter((name) => name.endsWith('.ts'))
    .filter((name) => !/\.spec\.ts$|\.d\.ts$|^test-utils\//.test(name))
    .filter((name) => statSync(join(srcDir, name)).isFile())
    .sort();
}

/**
 * The command: prints each refused statement of the files given (all of `src` with no argument), and returns 1 when there is one.
 * @param {string[]} args - The files, as paths from the working folder.
 * @returns {number} The exit code.
 */
function main(args) {
  const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const files = args.length
    ? args.map((file) => [file, resolve(file)])
    : sourceModules(srcDir).map((name) => [name, join(srcDir, name)]);
  let refused = 0;
  for (const [label, path] of files) {
    for (const { line, text } of topLevelEffects(
      readFileSync(path, 'utf8'),
      path,
    )) {
      console.log(`${label}:${line}: ${text.replace(/\s+/g, ' ')}`);
      refused += 1;
    }
  }
  return refused === 0 ? 0 : 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}

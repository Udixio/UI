import { dirname } from 'node:path';
import ts from 'typescript';

export interface RewriteResult {
  code: string;
  /** The names the template now imports from the package, as the package exports them. */
  importedNames: string[];
}

const isRelative = (specifier: string): boolean =>
  specifier.startsWith('./') || specifier.startsWith('../');

/**
 * Turns a component's source into a template an app can own: every relative import becomes one import from the
 * package's public entry, so the copy keeps the package's hooks and parts instead of carrying copies of them.
 */
export function rewriteRelativeImports(
  source: string,
  fileName: string,
  packageName: string,
): RewriteResult {
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const specifiers: string[] = [];
  const importedNames: string[] = [];
  const removed: { start: number; end: number }[] = [];

  for (const statement of file.statements) {
    const moduleSpecifier =
      (ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement)) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
        ? statement.moduleSpecifier.text
        : undefined;
    if (moduleSpecifier === undefined || !isRelative(moduleSpecifier)) {
      continue;
    }
    if (ts.isExportDeclaration(statement)) {
      throw new Error(
        `${fileName}: a template cannot re-export from "${moduleSpecifier}".`,
      );
    }
    const clause = (statement as ts.ImportDeclaration).importClause;
    if (
      !clause ||
      clause.name ||
      !clause.namedBindings ||
      !ts.isNamedImports(clause.namedBindings)
    ) {
      throw new Error(
        `${fileName}: only named imports can come from "${moduleSpecifier}" in a template, so they can be read from the package's entry.`,
      );
    }
    for (const element of clause.namedBindings.elements) {
      const exported = (element.propertyName ?? element.name).text;
      const local = element.name.text;
      const typeOnly = clause.isTypeOnly || element.isTypeOnly;
      specifiers.push(
        `${typeOnly ? 'type ' : ''}${exported === local ? local : `${exported} as ${local}`}`,
      );
      importedNames.push(exported);
    }
    let end = statement.getEnd();
    if (source[end] === '\n') end += 1;
    removed.push({ start: statement.getStart(file), end });
  }

  if (removed.length === 0) {
    return { code: source, importedNames };
  }

  const merged = `import { ${specifiers.join(', ')} } from '${packageName}';\n`;
  let code = '';
  let cursor = 0;
  removed.forEach((range, index) => {
    code += source.slice(cursor, range.start);
    if (index === 0) code += merged;
    cursor = range.end;
  });
  code += source.slice(cursor);
  return { code, importedNames };
}

/** The names a package's entry exports, read with the package's own compiler settings. */
export function readPublicExports(
  tsconfigPath: string,
  entry: string,
): Set<string> {
  const config = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  if (config.error) {
    throw new Error(
      ts.flattenDiagnosticMessageText(config.error.messageText, '\n'),
    );
  }
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    dirname(tsconfigPath),
  );
  const program = ts.createProgram({
    rootNames: [entry],
    options: {
      ...parsed.options,
      noEmit: true,
      composite: false,
      incremental: false,
    },
  });
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entry);
  const symbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
  if (!symbol) {
    throw new Error(`Cannot read the exports of ${entry}.`);
  }
  return new Set(
    checker.getExportsOfModule(symbol).map((exported) => exported.getName()),
  );
}

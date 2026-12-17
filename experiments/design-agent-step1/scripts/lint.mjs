#!/usr/bin/env node
// Lint a design agent project with the Udixio design-system rules:
//   node scripts/lint.mjs <projectDir>
// Runs ESLint on <projectDir>/src with tools/eslint-plugin-udixio, the theme colours coming from
// <projectDir>/theme.config.ts. Prints one line per finding, "file:line rule message", then the count per
// rule; exits 1 when there is an error (warnings do not fail the run).
import { ESLint } from 'eslint';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import {
  createConfig,
  loadThemeColorKeys,
  PLUGIN_NAME,
} from '../tools/eslint-plugin-udixio/index.mjs';

export async function lintProject(projectDir) {
  const root = resolve(projectDir);
  const themeColorKeys = await loadThemeColorKeys(root);
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      { ignores: ['**/*.generated.*', '**/node_modules/**'] },
      ...createConfig(themeColorKeys, { parser: tseslint.parser }),
    ],
  });
  const results = await eslint.lintFiles(['src/**/*.{ts,tsx,js,jsx,mjs}']);
  const findings = results.flatMap((result) =>
    result.messages.map((message) => ({
      file: relative(root, result.filePath),
      line: message.line,
      rule: message.ruleId ?? 'parse-error',
      severity: message.severity === 2 ? 'error' : 'warn',
      message: message.message,
    })),
  );
  return { findings, files: results.length };
}

export function countByRule(findings) {
  const counts = new Map();
  for (const { rule } of findings)
    counts.set(rule, (counts.get(rule) ?? 0) + 1);
  return counts;
}

async function main(argv) {
  const [projectDir] = argv;
  if (!projectDir) {
    console.error('usage: node scripts/lint.mjs <projectDir>');
    return 2;
  }
  const { findings, files } = await lintProject(projectDir);
  for (const { file, line, rule, message } of findings)
    console.log(`${file}:${line} ${rule} ${message}`);

  const errors = findings.filter(
    (finding) => finding.severity === 'error',
  ).length;
  console.log(
    `\n${files} files, ${errors} errors, ${findings.length - errors} warnings`,
  );
  for (const [rule, count] of [...countByRule(findings)].sort())
    console.log(`  ${rule}: ${count}`);
  return errors > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}

export { PLUGIN_NAME };

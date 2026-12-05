import {
  EXIT_FINDINGS,
  EXIT_OK,
  EXIT_USAGE,
  type ExitCode,
} from '../exit-codes';
import { formatFinding } from '../finding';
import { lintProject, type LintOptions } from './lint-project';

export interface LintIo {
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
}

export const LINT_USAGE = 'usage: udixio-design lint [projectDir]';

/**
 * The command: prints the findings of a project's source through io, then how many files were read and how many
 * findings each rule made, and resolves the exit code (1 when a rule of level FAIL objects, 0 otherwise).
 */
export async function runLint(
  argv: readonly string[],
  io: LintIo,
  options: LintOptions = {},
): Promise<ExitCode> {
  const [projectDir = '.', ...extra] = argv;
  if (extra.length > 0) {
    io.stderr(LINT_USAGE);
    return EXIT_USAGE;
  }
  const { findings, files } = await lintProject(projectDir, options);
  for (const finding of findings) io.stdout(formatFinding(finding));

  const failures = findings.filter((finding) => finding.level === 'FAIL');
  const warnings = findings.filter((finding) => finding.level === 'WARN');
  io.stdout('');
  io.stdout(
    `lint: ${files} files, ${failures.length} errors, ${warnings.length} warnings`,
  );
  const counts = new Map<string, number>();
  for (const { kind, level } of findings) {
    if (level !== 'INFO') counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  for (const [kind, count] of [...counts].sort())
    io.stdout(`  ${kind}: ${count}`);
  return failures.length > 0 ? EXIT_FINDINGS : EXIT_OK;
}

import { applyAccepted } from '../accept';
import { readAccept } from '../design-config';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from '../exit-codes';
import { printFindings } from '../finding-docs';
import { lintProject, type LintOptions } from './lint-project';

export interface LintIo {
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
}

/**
 * The command: prints the findings of the folders and files of a project through io (its source folders when paths is
 * empty), then how many files were read and how many findings each rule made, and resolves the exit code (1 when a
 * rule of level FAIL objects, 0 otherwise). A path that is missing or outside the project throws (see checkedPaths):
 * the command line is checked by the caller.
 */
export async function runLint(
  projectDir: string,
  paths: readonly string[],
  io: LintIo,
  options: LintOptions = {},
): Promise<ExitCode> {
  const { findings: detected, files } = await lintProject(projectDir, {
    ...options,
    paths,
  });
  const findings = applyAccepted(detected, await readAccept(projectDir));
  await printFindings(io, findings, projectDir);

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

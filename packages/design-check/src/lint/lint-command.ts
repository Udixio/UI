import type { Command } from '../dispatch';

/** The `lint` command. Its code is loaded when it runs: the TypeScript compiler it reads files with is not light. */
export const lintCommand: Command = {
  summary: "checks the project's source against the design system's rules",
  async run(args) {
    const { runLint } = await import('./run-lint');
    return runLint(args, {
      stdout: (line) => console.log(line),
      stderr: (line) => console.error(line),
    });
  },
};

/** The output of a command: one line at a time, as the terminal would print it. */
export interface CommandIo {
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
}

/** The terminal. */
export const consoleIo: CommandIo = {
  stdout: (line) => console.log(line),
  stderr: (line) => console.error(line),
};

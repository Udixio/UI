// The timing log of the commands, behind the UDIXIO_DESIGN_TIMING variable (any value but empty or 0): each timed step is
// printed to stderr with its duration and the steps it runs in, as "timing width 1440 > tab Pricing > click: 412 ms". It
// is how the time of a probe is read (where the waits and the checks are), and it never changes what a command prints.
import { AsyncLocalStorage } from 'node:async_hooks';

/** The environment variable that turns the timing log on. */
export const TIMING_ENV = 'UDIXIO_DESIGN_TIMING';

/** Where a timing log is kept: whether it is on, and where its lines go. */
export interface TimingOptions {
  readonly enabled: () => boolean;
  readonly write: (line: string) => void;
}

/** The timed steps of a log: timed runs a step and logs its duration under the steps it is in. */
export interface Timing {
  timed<T>(label: string, work: () => T | Promise<T>): Promise<T>;
}

/** Whether a value of the variable turns the log on: anything but nothing and 0. */
export function timingEnabled(value: string | undefined): boolean {
  return value !== undefined && value !== '' && value !== '0';
}

/** A timing log with its own options (the tests give it a sink; the commands use timed below). */
export function createTiming({ enabled, write }: TimingOptions): Timing {
  const steps = new AsyncLocalStorage<readonly string[]>();
  return {
    async timed<T>(label: string, work: () => T | Promise<T>): Promise<T> {
      if (!enabled()) return work();
      const path = [...(steps.getStore() ?? []), label];
      const started = performance.now();
      try {
        return await steps.run(path, async () => work());
      } finally {
        const ms = Math.round(performance.now() - started);
        write('timing ' + path.join(' > ') + ': ' + ms + ' ms');
      }
    },
  };
}

const log = createTiming({
  enabled: () => timingEnabled(process.env[TIMING_ENV]),
  write: (line) => process.stderr.write(line + '\n'),
});

/** Runs work as a timed step of the command's log: its duration, and the steps inside it, are printed when it is on. */
export const timed = log.timed;

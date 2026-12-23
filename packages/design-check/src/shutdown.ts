// What an interrupted command ends: the servers it started and the browsers it opened. Playwright's own handlers would end
// the process at once, before a server is stopped, so the browsers are launched without them (browser.ts), and the
// commands end what they own here. A SIGINT, SIGHUP or SIGTERM stops everything owned, then ends the process with the
// code a shell reports for the signal. A process that exits some other way kills the servers at once, from its exit.

/** Something a command started, which an interrupt stops and the end of the process kills. */
export interface Owned {
  /** Ends it, and resolves once it has ended. */
  stop(): Promise<void>;
  /** Ends it at once, without waiting: the process is exiting. */
  kill(): void;
}

// The exit codes of an interrupted command: 128 and the number of its signal, as a shell reports them.
const SIGNAL_EXIT_CODES: Readonly<Partial<Record<NodeJS.Signals, number>>> = {
  SIGHUP: 129,
  SIGINT: 130,
  SIGTERM: 143,
};
// Whatever the stops of an interrupted command have not ended by then is left to the exit.
const STOP_LIMIT_MS = 10000;

const owned = new Set<Owned>();

async function onSignal(signal: NodeJS.Signals): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((done) => {
    timer = setTimeout(done, STOP_LIMIT_MS);
  });
  await Promise.race([
    Promise.allSettled([...owned].map((item) => item.stop())),
    limit,
  ]);
  clearTimeout(timer);
  process.exit(SIGNAL_EXIT_CODES[signal] ?? 1);
}

const onExit = (): void => {
  for (const item of owned) item.kill();
};

const signalListeners = new Map<NodeJS.Signals, () => void>(
  (Object.keys(SIGNAL_EXIT_CODES) as NodeJS.Signals[]).map((signal) => [
    signal,
    () => void onSignal(signal),
  ]),
);

function install(): void {
  for (const [signal, listener] of signalListeners)
    process.on(signal, listener);
  process.on('exit', onExit);
}

function uninstall(): void {
  for (const [signal, listener] of signalListeners)
    process.off(signal, listener);
  process.off('exit', onExit);
}

/**
 * Keeps an item to be stopped by an interrupt, while it is owned. The returned function releases it: call it once the
 * item has ended. The signal handlers are installed while anything is owned, and only then.
 */
export function own(item: Owned): () => void {
  owned.add(item);
  if (owned.size === 1) install();
  return () => {
    if (owned.delete(item) && owned.size === 0) uninstall();
  };
}

import type {
  DynamicThemeWorker,
  DynamicThemeWorkerInboundMessage,
} from './dynamic-theme-runtime';
import { loadDynamicThemeWorker } from './load-dynamic-theme-worker.browser';

/** Stands for the worker while it downloads: keeps the messages, then hands them over. */
class PendingThemeWorker implements DynamicThemeWorker {
  onmessage: DynamicThemeWorker['onmessage'] = null;
  onerror: DynamicThemeWorker['onerror'] = null;
  onmessageerror: DynamicThemeWorker['onmessageerror'] = null;

  private worker: DynamicThemeWorker | null = null;
  private waiting: DynamicThemeWorkerInboundMessage[] = [];
  private terminated = false;

  constructor() {
    loadDynamicThemeWorker().then(
      (worker) => this.connect(worker),
      (error: unknown) =>
        this.onerror?.(
          new ErrorEvent('error', {
            error,
            message: error instanceof Error ? error.message : String(error),
          }),
        ),
    );
  }

  postMessage(message: DynamicThemeWorkerInboundMessage): void {
    if (this.worker) this.worker.postMessage(message);
    else this.waiting.push(message);
  }

  terminate(): void {
    this.terminated = true;
    this.waiting = [];
    this.worker?.terminate();
  }

  private connect(worker: DynamicThemeWorker | null): void {
    if (!worker) return;
    if (this.terminated) {
      worker.terminate();
      return;
    }
    worker.onmessage = (event) => this.onmessage?.(event);
    worker.onerror = (event) => this.onerror?.(event);
    worker.onmessageerror = (event) => this.onmessageerror?.(event);
    this.worker = worker;
    for (const message of this.waiting) worker.postMessage(message);
    this.waiting = [];
  }
}

/**
 * Creates the shared worker at once, and keeps its messages until it is downloaded.
 *
 * @deprecated Use `loadDynamicThemeWorker()`, which says when the worker is ready.
 */
export function createDynamicThemeWorker(): DynamicThemeWorker {
  return new PendingThemeWorker();
}

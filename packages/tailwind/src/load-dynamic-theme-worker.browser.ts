import type { DynamicThemeWorker } from './dynamic-theme-runtime';

/** Downloads and starts the shared worker used by every framework adapter. */
export async function loadDynamicThemeWorker(): Promise<DynamicThemeWorker | null> {
  const { startInlinedThemeWorker } =
    await import('./dynamic-theme-worker.inline.browser');
  return startInlinedThemeWorker();
}

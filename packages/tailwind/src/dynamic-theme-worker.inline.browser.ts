import DynamicThemeWorkerConstructor from './dynamic-theme.worker.ts?worker&inline';
import type { DynamicThemeWorker } from './dynamic-theme-runtime';

/**
 * Starts the worker, whose whole script is inlined in this module: a second copy of the theme engine. Import this module
 * on demand only, so that a page which never changes its theme does not download it (load-dynamic-theme-worker.browser.ts).
 */
export function startInlinedThemeWorker(): DynamicThemeWorker {
  return new DynamicThemeWorkerConstructor() as unknown as DynamicThemeWorker;
}

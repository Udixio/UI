import type { Framework } from './frameworks';

/**
 * The examples that do not look the same as in React yet, and why: `{ angular: { 'chip-states': 'Chip: …' } }`. Each
 * has its own reference images (`*.angular.png`, `*.svelte.png`), so it is still protected against a regression.
 *
 * An entry is a defect to fix, not a setting: once the framework looks like React, a test asks to remove it.
 */
export const knownDifferences: Partial<
  Record<Framework, Record<string, string>>
> = {};

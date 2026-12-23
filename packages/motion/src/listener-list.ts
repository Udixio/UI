// The listener lists of the definition stores: a list is a Set kept on globalThis under a symbol, so that every copy of the package on a
// page shares the listeners it holds. Functions only, with no top-level statement: a bundler may then drop the module when nothing uses it.

/**
 * The list kept on globalThis under `key`, made on first use: every copy of the package on a page shares it.
 * @param key - The symbol the list is kept under.
 * @returns The list, which the caller may change.
 */
export function listenerSet<L>(key: symbol): Set<L> {
  const shared = globalThis as unknown as Record<symbol, unknown>;
  shared[key] ??= new Set<L>();
  return shared[key] as Set<L>;
}

/**
 * Adds a listener to a list.
 * @param set - The list.
 * @param listener - The listener to add.
 * @returns The function that removes the listener from the list.
 */
export function subscribe<L>(set: Set<L>, listener: L): () => void {
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

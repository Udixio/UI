/** A cache of derived values that keeps at most its capacity of them. */
export interface BoundedCache<K, V> {
  /** The value kept under a key, which becomes the most recently used; undefined when none is kept. */
  get(key: K): V | undefined;
  /** Keeps a value under a key as the most recently used one, and forgets the least recently used past the capacity. */
  set(key: K, value: V): void;
}

/**
 * An empty cache of at most `capacity` entries. An inline spec may compute its params at each render, so a cache keyed by them must not
 * grow without end.
 * @param capacity - The most entries the cache keeps, at least one.
 * @returns The cache.
 */
export function boundedCache<K, V>(capacity: number): BoundedCache<K, V> {
  const entries = new Map<K, V>();
  return {
    get(key) {
      if (!entries.has(key)) return undefined;
      const value = entries.get(key) as V;
      entries.delete(key);
      entries.set(key, value);
      return value;
    },
    set(key, value) {
      entries.delete(key);
      entries.set(key, value);
      if (entries.size > capacity)
        entries.delete(entries.keys().next().value as K);
    },
  };
}

// Runs work on several items at once, at most a given number at a time, and resolves the results in the items' order:
// how a command reads several widths of one page in one browser without waiting for each in turn.

/**
 * Resolves work of each item, in the items' order, running at most `limit` of them at once. The first that rejects
 * rejects the whole once the items already started have settled, so that none is left running.
 */
export async function mapInOrder<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Number.isInteger(limit) || limit < 1)
    throw new RangeError('limit must be a whole number above 0: ' + limit);
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  let failure: { readonly error: unknown } | null = null;
  const worker = async (): Promise<void> => {
    while (failure === null && next < items.length) {
      const index = next++;
      try {
        results[index] = await work(items[index] as T, index);
      } catch (error) {
        failure ??= { error };
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  if (failure !== null) throw (failure as { readonly error: unknown }).error;
  return results;
}

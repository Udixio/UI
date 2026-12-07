// The loader of a lazy module: a module loads once, and a failed load is tried again after `LOAD_RETRY_MS`. The lazy entries of
// `feature-loader.ts`, the axis-split entry of `axis-split-loader.ts` and the layout engine of `layout-loader.ts` load through it.

/**
 * How long a failed load waits before it is tried again. A call inside the window rejects with the error of that load and makes no
 * request: a claim that may split asks for the axis-split entry in each frame of a scroll, and a lost network would be asked each time.
 * 2000 ms: a lost network is asked at most once every two seconds, and a network that comes back is asked again within two seconds.
 */
export const LOAD_RETRY_MS = 2000;

/**
 * A loader of a module: the module loads once, and a failed load rejects. A later call tries again once `LOAD_RETRY_MS` has passed
 * since the failure, and rejects with the error of the failure before that.
 */
export function loader(load: () => Promise<unknown>): () => Promise<void> {
  let loading: Promise<void> | undefined;
  let failure: { readonly error: unknown; readonly at: number } | undefined;
  return () => {
    if (failure !== undefined && Date.now() - failure.at < LOAD_RETRY_MS)
      return Promise.reject(failure.error);
    loading ??= load().then(
      () => {
        failure = undefined;
      },
      (error) => {
        loading = undefined;
        failure = { error, at: Date.now() };
        throw error;
      },
    );
    return loading;
  };
}

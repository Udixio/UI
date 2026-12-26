import { useCallback, useEffect, useState } from 'react';
import { readThemeKeys, type ThemeKeys } from '@/lib/theme-keys.ts';

/** Waits for the running transitions of a part: until they end, its colours are none of the theme's. */
const settled = (part: Element) =>
  Promise.allSettled(
    part
      .getAnimations({ subtree: true })
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
      .map(({ finished }) => finished),
  );

export interface ReadPart {
  part: HTMLElement;
  keys: ThemeKeys;
}

/** What one part of a preview takes from the theme: `readPart` picks the part, whose changes are followed while `isShown`. */
export const useThemeKeys = (roles: readonly string[], isShown: boolean) => {
  const [read, setRead] = useState<ReadPart | null>(null);
  const part = read?.part;

  const readPart = useCallback(
    (next: HTMLElement) =>
      setRead({ part: next, keys: readThemeKeys(next, roles) }),
    [roles],
  );

  /** Reads the same part again, unless another one was picked in the meantime. */
  const refresh = useCallback(
    (same: HTMLElement) => {
      const keys = readThemeKeys(same, roles);
      setRead((current) =>
        current?.part === same ? { part: same, keys } : current,
      );
    },
    [roles],
  );

  useEffect(() => {
    if (!part || !isShown) return undefined;

    let frame = 0;
    const readOnceSettled = async () => {
      await settled(part);
      if (frame) refresh(part);
    };
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => void readOnceSettled());
    };
    const observer = new MutationObserver(follow);
    observer.observe(part, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    // A native checkbox changes state without a change of the tree.
    part.addEventListener('change', follow);
    follow();

    return () => {
      observer.disconnect();
      part.removeEventListener('change', follow);
      cancelAnimationFrame(frame);
      frame = 0;
    };
  }, [part, isShown, refresh]);

  return { read, readPart };
};

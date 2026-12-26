import { type RefObject, useCallback, useEffect, useState } from 'react';
import { readThemeKeys, type ThemeKeys } from '@/lib/theme-keys.ts';

const NO_KEYS: ThemeKeys = { roles: [], fonts: [] };

/** Waits for the running transitions of a part: until they end, its colours are none of the theme's. */
const settled = (part: Element) =>
  Promise.allSettled(
    part
      .getAnimations({ subtree: true })
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
      .map(({ finished }) => finished),
  );

/** What a part of the preview takes from the theme, read when `open` turns on and followed until it turns off. */
export const useThemeKeys = (
  partRef: RefObject<HTMLElement | null>,
  roles: readonly string[],
) => {
  const [open, setIsOpen] = useState(false);
  const [keys, setKeys] = useState(NO_KEYS);

  const read = useCallback(() => {
    if (partRef.current) setKeys(readThemeKeys(partRef.current, roles));
  }, [partRef, roles]);

  const setOpen = useCallback(
    (next: boolean) => {
      // Read before the surface opens: it opens at the height of what it says.
      if (next) read();
      setIsOpen(next);
    },
    [read],
  );

  useEffect(() => {
    const part = partRef.current;
    if (!open || !part) return undefined;

    let frame = 0;
    const readOnceSettled = async () => {
      await settled(part);
      if (frame) read();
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
  }, [open, partRef, read]);

  return { keys, open, setOpen };
};

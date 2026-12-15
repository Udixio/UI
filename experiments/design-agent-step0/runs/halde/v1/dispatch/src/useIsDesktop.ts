import { useSyncExternalStore } from 'react';

/** Tailwind's `lg` breakpoint: the width from which the board is a table. */
const DESKTOP_QUERY = '(min-width: 64rem)';

const subscribe = (notify: () => void) => {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

const getSnapshot = () => window.matchMedia(DESKTOP_QUERY).matches;

export const useIsDesktop = (): boolean =>
  useSyncExternalStore(subscribe, getSnapshot, () => true);

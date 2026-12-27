import { type ComponentType, useEffect, useState } from 'react';
import { useStore } from '@nanostores/react';
import { themeEngineNeededStore } from '@/stores/themeEngineStore.ts';

/** Puts the theme that the visitor composes on the site, and downloads the engine for it only then. */
export const ThemeProvider = () => {
  const isNeeded = useStore(themeEngineNeededStore, { ssr: 'initial' });
  // Not a lazy component: React holds back what comes out of a Suspense for up to 300 ms, and the visitor's theme would show late.
  const [Engine, setEngine] = useState<ComponentType | null>(null);

  useEffect(() => {
    if (!isNeeded) return;
    void import('./ThemeEngine.tsx').then(({ ThemeEngine }) =>
      setEngine(() => ThemeEngine),
    );
  }, [isNeeded]);

  // Never null, which Astro cannot tell from a component of another framework.
  return <>{Engine && <Engine />}</>;
};

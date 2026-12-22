'use client';

import '@udixio/motion/presets';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

/**
 * What the browser needs once for the whole app: the motion presets, which are defined where they are imported, and the
 * runtime theme. The theme config holds plugins, which a Server Component cannot pass as a prop: a client module imports it.
 */
export function Providers({ initialCss }: { initialCss: string }) {
  return <ThemeProvider config={themeConfig} initialCss={initialCss} />;
}

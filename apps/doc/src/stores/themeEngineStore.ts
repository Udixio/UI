import { atom } from 'nanostores';

/**
 * Whether the theme has to be computed in the browser. The stylesheet of the site already holds its own theme, in light and in dark: the
 * engine is for the pages that read or change the configuration (themeConfigStore.ts), then for the pages that follow them in the visit.
 */
export const themeEngineNeededStore = atom(false);

import { type ConfigInterface, Variants } from '@udixio/theme';
import { computed } from 'nanostores';
import {
  resolveSourceColor,
  setSiteMode,
  themeConfigStore,
} from '@/stores/themeConfigStore';
import { setSourceColor, SOURCE_COLORS } from '../sourceColorChoices';

/**
 * What the home page's theme panel shows and sets: the theme of the site itself. The page renders the same panel with the React, the
 * Angular and the Svelte adapters. They read one store, so that a change made in one is there in the others.
 */
export type PanelState = {
  /** The source color, as a hex. */
  source: string;
  contrast: number;
  isDark: boolean;
};

export const panelState = ({
  sourceColor,
  contrastLevel = 0,
  isDark = true,
}: ConfigInterface): PanelState => ({
  source: resolveSourceColor(sourceColor).hex.toUpperCase(),
  contrast: contrastLevel,
  isDark,
});

export const panelStore = computed(themeConfigStore, panelState);

export { setSiteMode as setDark };

const set = (change: Partial<ConfigInterface>) =>
  themeConfigStore.set({ ...themeConfigStore.get(), ...change });

export const setContrast = (contrastLevel: number) => set({ contrastLevel });

/** The color after the current one, in the list that the page offers. */
export const nextColor = () => {
  const { source } = panelStore.get();
  const index = SOURCE_COLORS.findIndex(({ hex }) => hex === source);
  setSourceColor(SOURCE_COLORS[(index + 1) % SOURCE_COLORS.length].hex);
};

/** The theme the site is published with. The mode stays the visitor's. */
export const resetTheme = () => {
  setSourceColor(SOURCE_COLORS[0].hex);
  set({ variant: Variants.Udixio, contrastLevel: 0 });
};

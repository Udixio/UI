import { Color } from '@udixio/theme';
import { themeConfigStore } from '@/stores/themeConfigStore';

/** The source colors that the home page offers. The first one is the site's own. */
export const SOURCE_COLORS = [
  { name: 'Lavender', hex: '#D0BCFE' },
  { name: 'Coral', hex: '#FF5A36' },
  { name: 'Sun', hex: '#FFC400' },
  { name: 'Lime', hex: '#7BD13B' },
  { name: 'Lagoon', hex: '#00C2A8' },
  { name: 'Cobalt', hex: '#2F6BFF' },
] as const;

/** Gives the whole site another source color: `ThemeProvider` computes every role from it again, in the page. */
export const setSourceColor = (hex: string) =>
  themeConfigStore.set({
    ...themeConfigStore.get(),
    sourceColor: Color.fromHex(hex),
  });

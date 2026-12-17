import { defineConfig } from '@udixio/tailwind';
import { Color, Variants } from '@udixio/theme';

export default defineConfig({
  // Vivid orchid-magenta (HCT hue 339): bright and energetic, far from the navy of
  // bank sites and from money green. It resolves to a primary that keeps white text
  // at 4.68:1 (RGAA AA).
  sourceColor: '#CC22B8',

  // Udixio variant: lets the palettes below be set by hand, generates the tokens of the
  // custom `sky` palette, and its adaptive contrast keeps every on-colour readable.
  variant: Variants.Udixio,

  // Level 0 is already WCAG AA / RGAA (4.5:1 text, 3:1 large text and controls).
  // Raising it would darken the primary into a heavy mulberry and lose the vivid look.
  contrastLevel: 0,

  // The light theme is the reference; dark is the same brand with the `dark` class on <html>.
  darkMode: 'class',
  darkSelector: '.dark',
  outFile: 'src/udixio.generated.css',

  palettes: {
    // Cool steel blue, 100 degrees round the wheel from the primary, kept quiet (chroma 28):
    // code, data and tonal controls, so the product reads as engineered next to the vivid brand.
    secondary: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-100).hue,
      chroma: 28,
    }),
    // Violet, 55 degrees on the cool side of the primary: the middle of the brand gradient and
    // the highlights. Kept off the warm side so no brand colour sits near the error red.
    tertiary: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-55).hue,
      chroma: 70,
    }),
    // Azure, 115 degrees from the primary: the cool end of the brand gradient.
    sky: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-115).hue,
      chroma: 75,
    }),
    // Neutrals take the secondary's cool hue at chroma 6: a crisp, luminous base and a deep
    // cool ink for text, so figures and code look exact. Warmth comes from the accent only.
    neutral: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-100).hue,
      chroma: 6,
    }),
    // Error moved to a red-orange (hue 28): at least 49 degrees from the primary and 100 or
    // more from the violet and azure, and clear of the whole gradient path (azure to magenta),
    // so a failed payment never reads as a brand flourish and a highlight never as a warning.
    error: (_context, base) => ({ ...base!, hue: 28 }),
  },

  // The gradient field: three saturated mid tones (not the pale containers), azure then
  // violet then magenta. Slightly deeper in dark mode so the field stays luminous, not glaring.
  colors: ({ context }) => ({
    // Text ink: a deep cool tone (10) in light mode, a pale one (90) in dark mode.
    onSurface: Color.fromPalette('neutral', { tone: () => (context.isDark ? 90 : 10) }),
    gradientStart: Color.fromPalette('sky', { tone: () => (context.isDark ? 52 : 62) }),
    gradientMid: Color.fromPalette('tertiary', { tone: () => (context.isDark ? 48 : 56) }),
    gradientEnd: Color.fromPalette('primary', { tone: () => (context.isDark ? 52 : 58) }),
  }),

  fontFamily: {
    // Geist: a refined, even neo-grotesque with tabular lining figures. At weights 400 to 500
    // and tight tracking, large headlines read calm and exact.
    // The fallback goes through var(): a plain name is emitted quoted, and a quoted
    // "sans-serif" is read as a family name, not as the generic keyword.
    expressive: ['Geist', 'var(--font-fallback, system-ui, sans-serif)'],
    // Figtree: open and very legible at 16px; carries body, titles and labels.
    neutral: ['Figtree', 'var(--font-fallback, system-ui, sans-serif)'],
  },

  fontStyles: {
    // Marketing scale: light, tightly tracked headlines (400 to 500) over a 16-18px body.
    // These are the base (mobile) sizes: the engine adds 12.5% from the lg breakpoint (display large: 64px, then 72px).
    display: {
      large: { fontSize: 4, lineHeight: 4.25, fontWeight: 400, letterSpacing: -0.14 },
      medium: { fontSize: 3.25, lineHeight: 3.5, fontWeight: 400, letterSpacing: -0.11 },
      small: { fontSize: 2.5, lineHeight: 2.875, fontWeight: 500, letterSpacing: -0.07 },
    },
    headline: {
      large: { fontSize: 2.25, lineHeight: 2.75, fontWeight: 500, letterSpacing: -0.05 },
      medium: { fontSize: 1.875, lineHeight: 2.375, fontWeight: 500, letterSpacing: -0.04 },
      small: { fontSize: 1.5, lineHeight: 2, fontWeight: 500, letterSpacing: -0.025 },
    },
    // Body at 16-18px with generous leading: no block of text smaller than 16px on the main reading path.
    body: {
      large: { fontSize: 1.125, lineHeight: 1.75, fontWeight: 400 },
      medium: { fontSize: 1, lineHeight: 1.5, fontWeight: 400 },
      small: { fontSize: 0.875, lineHeight: 1.25, fontWeight: 400 },
    },
    // Titles and labels stay at 600 (the only heavy weight): they stand out against the light headlines.
    title: {
      large: { fontSize: 1.25, lineHeight: 1.75, fontWeight: 600 },
      medium: { fontSize: 1, lineHeight: 1.5, fontWeight: 600 },
      small: { fontSize: 0.875, lineHeight: 1.25, fontWeight: 600 },
    },
    label: {
      large: { fontSize: 0.875, lineHeight: 1.25, fontWeight: 600 },
      medium: { fontSize: 0.75, lineHeight: 1, fontWeight: 600, letterSpacing: 0.01 },
      small: { fontSize: 0.75, lineHeight: 1, fontWeight: 600, letterSpacing: 0.01 },
    },
  },
});

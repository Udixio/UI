import { defineConfig } from '@udixio/tailwind';
import { Variants } from '@udixio/theme';

// Heavier weight for the condensed expressive face, derived once for all three sizes of a role.
const heavy = {
  large: { fontWeight: 600 },
  medium: { fontWeight: 600 },
  small: { fontWeight: 600 },
};

export default defineConfig({
  // Slate blue, hue 252: the colour of Angers roofs, cool and sober, and it leaves the warm hues
  // free to mean "someone must act".
  sourceColor: '#2D5B87',
  outFile: 'src/udixio.generated.css',

  // Udixio: primary keeps the source colour's own chroma (what the client approved is what shows),
  // surfaces take a faint tint of the same hue, and a palette added below generates its own
  // bg-/text-/container tokens.
  variant: Variants.Udixio,

  // Standard contrast: already AA on every text/background pair, and any positive level turns the
  // quiet container tints (the states "assigned" and "delivered" rely on them) into mid-tone fills,
  // so that nothing stands out on the board any more.
  contrastLevel: 0,

  palettes: {
    // "Waiting for a person to decide" (a delivery without a courier): the complement of the source
    // hue, which lands on amber, clearly apart from the blue actions and the red of errors.
    // More chroma than the source, because amber at the source chroma turns brown.
    attention: ({ sourceColor }) => ({
      hue: sourceColor.rotate(180).hue,
      chroma: sourceColor.chroma * 1.5,
    }),
  },

  fontFamily: {
    // Signage-style condensed face: short French words and big numbers fit narrow columns.
    expressive: ['Barlow Semi Condensed', 'Arial Narrow', 'sans-serif'],
    // Plain, tabular-capable text face for the board, the forms and every sentence.
    neutral: ['Inter', 'system-ui', 'sans-serif'],
  },

  // Display and headline use the condensed face: at the default 400 it is too thin to hold a title.
  fontStyles: { display: heavy, headline: heavy },
});

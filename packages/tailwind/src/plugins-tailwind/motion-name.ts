import plugin, { PluginAPI } from 'tailwindcss/plugin';

/**
 * The words of the per-trigger motion variables, in the order the motion
 * package declares them (`MOTION_VARIABLE_WORDS` in `@udixio/motion`). The
 * two packages hold the same list and do not depend on each other: a test of
 * `@udixio/motion` fails when the two differ.
 */
export const MOTION_VARIABLE_WORDS = [
  'enter',
  'exit',
  'change',
  'in-view',
  'hover',
  'focus',
  'press',
  'scroll',
  'pointer',
  'loop',
] as const;

/**
 * `motion-[name]` and `motion-none`: set `--udx-motion`, the motion an element
 * plays at each trigger in place of its own (see `@udixio/motion`, "Motion per
 * breakpoint"). A matched utility, so every variant applies:
 * `md:motion-[fade]`, `hover:motion-none`.
 *
 * `motion-<trigger>-[name]` and `motion-<trigger>-none` set the variable of one
 * trigger (`--udx-motion-<trigger>`), one per word of
 * `MOTION_VARIABLE_WORDS`; `motion-layout-none` turns the layout motion off.
 *
 * The name is written as given. A name the motion package does not define of
 * the same kind is ignored at runtime, so nothing is checked here. Motion names
 * are not theme values, hence the arbitrary form only.
 */
export const motionName = plugin(
  ({ matchUtilities, addUtilities }: PluginAPI) => {
    matchUtilities(
      { motion: (name: string) => ({ '--udx-motion': name }) },
      { values: { none: 'none' } },
    );

    for (const word of MOTION_VARIABLE_WORDS) {
      matchUtilities(
        {
          [`motion-${word}`]: (name: string) => ({
            [`--udx-motion-${word}`]: name,
          }),
        },
        { values: { none: 'none' } },
      );
    }

    addUtilities({
      '.motion-layout-none': { '--udx-motion-layout': 'none' },
    });
  },
);

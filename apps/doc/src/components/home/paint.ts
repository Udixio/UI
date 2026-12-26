import type { EngineTheme } from './engine';
import type { Paint } from './usePaint';
import { STEP } from './steps.ts';

/** `track` and `edge` are the two colors of the giant switch. `card` is only named where the usual card would hide what it holds. */
type Role = 'ground' | 'ink' | 'disc' | 'on-disc' | 'track' | 'edge' | 'card';
type Roles = Record<Exclude<Role, 'track' | 'edge' | 'card'>, string> &
  Partial<Record<Role, string>>;
type Pair = { ground: string; ink: string };

/** The colors of the page for one theme: all the roles of the theme, and the few that change from one step to the next. */
const paintOf = ({ variables, dark }: EngineTheme, roles: Roles): Paint => ({
  ...variables,
  // In the dark, the lowest surface is black and goes back: what stands out takes a higher one.
  '--card':
    variables[
      dark
        ? '--color-surface-container-high'
        : '--color-surface-container-lowest'
    ],
  '--rim':
    variables[dark ? '--color-on-surface' : '--color-surface-container-lowest'],
  ...(Object.fromEntries(
    Object.entries(roles).map(([name, role]) => [
      `--${name}`,
      variables[`--color-${role}`],
    ]),
  ) as Paint),
});
const container = (name: string): Pair => ({
  ground: `${name}-container`,
  ink: `on-${name}-container`,
});
/** The strongest ground of a theme. In the dark, the main color itself is too bright to fill a screen. */
const strong = ({ dark }: EngineTheme): Pair =>
  dark ? container('primary') : { ground: 'primary', ink: 'on-primary' };
/** A light ground, less colorful than the main one. In the dark there is no such pale color: the secondary one is only dull. */
const soft = ({ dark }: EngineTheme): Pair =>
  container(dark ? 'primary' : 'secondary');
/** The disc in the color of the words, on a strong ground. */
const reversed = ({ ground, ink }: Pair) => ({
  ground,
  ink,
  disc: ink,
  'on-disc': ground,
});
const mark = (name: string) => ({ disc: name, 'on-disc': `on-${name}` });
/** The page before anything is turned on. The server writes it too, for both modes. */
export const firstPaint = (theme: EngineTheme): Paint =>
  paintOf(theme, {
    ...(theme.dark
      ? { ground: 'surface-container-low', ink: 'on-surface' }
      : container('primary')),
    disc: 'outline',
    'on-disc': 'on-primary',
    track: theme.dark ? 'surface-container-high' : 'surface-container-lowest',
    edge: 'outline',
  });
/** The page once its switch is on. */
export const litPaint = (theme: EngineTheme): Paint => {
  const { ground, ink } = strong(theme);
  return paintOf(theme, {
    ground,
    ink,
    disc: ground,
    'on-disc': ink,
    track: ink,
    edge: ink,
  });
};

/** The themes that the page does not let its reader change, and the one that it starts from. */
export type Worlds = Record<'switch' | 'date' | 'kind' | 'reader', EngineTheme>;

/** What the colors of a step depend on: the theme of the reader, and what is on or open on the page. */
type Scenery = {
  world: Worlds;
  theme: EngineTheme;
  on: boolean;
  open: boolean;
};

export function paintOfStep(
  step: number,
  { world, theme, on, open }: Scenery,
): Paint {
  switch (step) {
    case STEP.switch:
      return on ? litPaint(world.switch) : firstPaint(world.switch);
    case STEP.date:
      return paintOf(world.date, {
        ...soft(world.date),
        ...mark('primary'),
      });
    case STEP.kind:
      return paintOf(world.kind, {
        // The components stand on surfaces of their own: in the dark, the card goes under them.
        ...(world.kind.dark && { card: 'surface' }),
        ...container('primary'),
        ...mark('primary'),
      });
    case STEP.wheel:
      return paintOf(theme, { ...container('primary'), ...mark('primary') });
    case STEP.tones:
      return paintOf(theme, {
        ground: 'surface-container-high',
        ink: 'on-surface',
        ...mark('primary'),
      });
    case STEP.springs:
      return paintOf(theme, { ...container('tertiary'), ...mark('tertiary') });
    case STEP.open:
      return paintOf(theme, {
        ...soft(theme),
        disc: open
          ? theme.dark
            ? 'surface-container-high'
            : 'surface-container-lowest'
          : 'secondary',
        'on-disc': 'on-secondary',
      });
    case STEP.framework:
      return paintOf(
        theme,
        reversed(
          theme.dark
            ? container('tertiary')
            : { ground: 'tertiary', ink: 'on-tertiary' },
        ),
      );
    default:
      return paintOf(theme, reversed(strong(theme)));
  }
}

const declare = (paint: Paint) =>
  Object.entries(paint)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
/** The first colors of the page as a style sheet, so that it has them before its script runs. */
export const firstStyle = (light: EngineTheme, dark: EngineTheme) =>
  `[data-home]{${declare(firstPaint(light))}}.dark [data-home]{${declare(firstPaint(dark))}}`;

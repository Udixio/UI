import {
  type API,
  Color,
  type ConfigInterface,
  loader,
  Variants,
} from '@udixio/theme';

/**
 * The theme act of the home page: a `theme.config.ts` that gains one setting at a time, and the colors `@udixio/theme` computes
 * from it at each step. The page renders the steps with the site's own source color, then computes them again in the browser when
 * the visitor picks another color or another mode.
 */
type StepConfig = Pick<
  ConfigInterface,
  'variant' | 'palettes' | 'contrastLevel'
>;

export const BRAND = '#FF5722';
export const OCEAN = '#006699';

const udixio = { variant: Variants.Udixio } satisfies StepConfig;
const branded = {
  ...udixio,
  palettes: { brand: BRAND },
} satisfies StepConfig;

/** What each step has in its configuration so far. */
export const THEME_STEPS = {
  tonalSpot: { variant: Variants.TonalSpot },
  neutral: { variant: Variants.Neutral },
  vibrant: { variant: Variants.Vibrant },
  expressive: { variant: Variants.Expressive },
  udixio,
  brand: branded,
  file: { ...branded, contrastLevel: 1 },
} as const satisfies Record<string, StepConfig>;

export type ThemeStepId = keyof typeof THEME_STEPS;
export const THEME_STEP_IDS = Object.keys(THEME_STEPS) as ThemeStepId[];

export type ThemeMode = { sourceColor: Color; isDark: boolean };

/** The colors of a theme, as the custom properties that the Tailwind color classes read. */
export type ThemeVariables = Record<`--color-${string}`, string>;

const kebab = (role: string) =>
  role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const variables = (api: API): ThemeVariables =>
  Object.fromEntries(
    [...api.colors.getAll()].map(([role, color]) => [
      `--color-${kebab(role)}`,
      color.hex,
    ]),
  );

/** Loads one theme per step. The function it returns computes all their colors for a source color and a mode. */
export async function loadThemeSteps(initial: ThemeMode) {
  const apis = await Promise.all(
    THEME_STEP_IDS.map((id) =>
      loader({ ...THEME_STEPS[id], ...initial }, false),
    ),
  );

  return ({
    sourceColor,
    isDark,
  }: ThemeMode): Record<ThemeStepId, ThemeVariables> =>
    Object.fromEntries(
      apis.map((api, index) => {
        api.context.update({ sourceColor, isDark });
        return [THEME_STEP_IDS[index], variables(api)];
      }),
    ) as Record<ThemeStepId, ThemeVariables>;
}

/** The roles that a configuration with nothing but a source color gives, as the names of their Tailwind classes. */
export async function themeRoles(sourceColor: Color): Promise<string[]> {
  const api = await loader({ sourceColor, variant: Variants.Udixio }, false);
  return [...api.colors.getAll().keys()].map(kebab);
}

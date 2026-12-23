import { DEFAULT_BACKGROUND_LEVEL } from './theme-draft.ts';

/**
 * The layer the udixio variant places each surface on, on the scale of `surfaceContainerTone`. `surfaceDim` and `surfaceBright` swap
 * theirs between the modes.
 */
export const SURFACE_LAYERS = {
  surface: { light: 0.5, dark: 0.5 },
  surfaceDim: { light: 5, dark: 0.5 },
  surfaceBright: { light: 0.5, dark: 5 },
  surfaceContainerLowest: { light: 0, dark: 0 },
  surfaceContainerLow: { light: 1, dark: 1 },
  surfaceContainer: { light: 2, dark: 2 },
  surfaceContainerHigh: { light: 3, dark: 3 },
  surfaceContainerHighest: { light: 4, dark: 4 },
} as const;

/** Level 0 brings `surface` to layer 0.1, next to white (or black); each level above the default adds a layer. */
const shiftOf = (level: number) =>
  level === 0 ? -0.4 : level - DEFAULT_BACKGROUND_LEVEL;

/** The layer a surface sits on once the background level is applied. */
export const surfaceLayerAt = (layer: number, level: number) =>
  Math.max(0, layer + shiftOf(level));

/**
 * The look of the home page's theme panel, shared by its React, Angular and Svelte versions: the page lays them exactly over each
 * other, so they take the same classes and the same words.
 */
export const panelLook = {
  /** Drawn smaller on a small laptop, where the stage is narrow. */
  root: 'flex w-85 flex-col gap-5 rounded-[2.5rem] bg-surface-container-lowest p-6 text-on-surface shadow-4 transition-colors duration-500 lg:w-116 lg:gap-7 lg:p-9 lg:max-xl:scale-75 xl:max-[90rem]:scale-85 in-data-live-panel:pointer-events-auto',
  header: 'flex items-center gap-3',
  title: 'flex-1 text-title-large',
  mode: 'text-body-large text-on-surface-variant',
  palette: 'grid grid-cols-4 gap-1.5',
  source:
    'col-span-4 rounded-[1.75rem] bg-primary transition-colors duration-500 px-6 py-7 font-[family-name:var(--font-roboto-flex)] text-[2.75rem] leading-none font-[680] tracking-[-0.03em] text-on-primary font-stretch-[118%] lg:py-9 lg:text-[3.5rem]',
  role: 'h-9 rounded-full transition-colors duration-500 lg:h-11',
  contrast: 'flex flex-col gap-2',
  contrastLabel: 'flex justify-between text-title-medium',
  contrastValue: 'tabular-nums',
  actions: 'flex items-center gap-3',
  color: 'flex-1',
} as const;

/** The colors that the engine makes from the source, beside it. */
export const PANEL_ROLES = [
  'bg-secondary',
  'bg-tertiary',
  'bg-primary-container',
  'bg-tertiary-container',
] as const;

export const panelWords = {
  title: 'Your theme',
  mode: 'Dark',
  contrast: 'Contrast',
  color: 'Next color',
  reset: 'Reset the theme',
} as const;

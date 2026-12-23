/**
 * The look of the home page's room control, shared by its React, Angular and Svelte versions (`src/examples/<framework>/home-room`):
 * the page lays them exactly over each other, so they take the same classes.
 */
export const roomPanel = {
  /** Drawn smaller on a small laptop, where it would cover the words beside it. */
  root: 'flex w-85 flex-col gap-6 rounded-[2.5rem] bg-surface-container-lowest p-7 text-on-surface shadow-4 lg:w-108 lg:gap-8 lg:p-10 lg:origin-right lg:max-xl:scale-75 xl:max-[90rem]:scale-85 in-data-live-panel:pointer-events-auto',
  header: 'flex items-center justify-between',
  title: 'text-title-large',
  target:
    'font-[family-name:var(--font-roboto-flex)] text-[8.5rem] leading-[0.8] font-[680] tracking-[-0.06em] tabular-nums font-stretch-[118%] text-primary lg:text-[12rem]',
  targetOff: 'text-outline',
  status: 'text-body-large text-on-surface-variant',
  scenes: 'flex gap-2',
  actions: 'flex items-center gap-3',
  save: 'flex-1',
} as const;

/** What the room does now, in words. */
export const roomStatus = (heating: boolean, target: number) =>
  heating ? `Heating to ${target}°` : 'Heating is off';

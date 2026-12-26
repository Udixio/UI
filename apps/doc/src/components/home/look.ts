/** What moves by a CSS transition does not when the system or the site asks for less motion. */
export const still =
  'motion-reduce:transition-none [html[data-motion-policy=reduce]_&]:transition-none';
/** The big titles of the page. */
export const display =
  'font-[family-name:var(--font-unbounded)] font-[750] leading-[1] tracking-[-.045em] text-balance';
export const title = `${display} text-[clamp(2rem,4vw,5.5rem)]`;
export const lead =
  'mt-6 max-w-[38ch] text-title-large lg:text-[clamp(1.375rem,1.45vw,2.25rem)] lg:leading-normal text-pretty';

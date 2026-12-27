import { atom } from 'nanostores';
import { dissolve } from '@/lib/dissolve';

/** Whether the site is in dark. Every page starts in dark, as the class of the body in layouts/layout.astro. */
export const darkModeStore = atom(true);

/** Puts the site in light or in dark: the class that the colors follow, and the mode that the theme is computed for. */
export const setSiteMode = (isDark: boolean) =>
  dissolve(() => {
    darkModeStore.set(isDark);
    document.body.classList.toggle('dark', isDark);
  });

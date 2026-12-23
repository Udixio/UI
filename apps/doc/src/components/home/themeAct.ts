import {
  resolveSourceColor,
  themeConfigStore,
} from '@/stores/themeConfigStore';
import {
  loadThemeSteps,
  type ThemeMode,
  type ThemeStepId,
  type ThemeVariables,
} from './themeSteps';

const paint = (element: HTMLElement, theme: ThemeVariables) => {
  for (const [name, value] of Object.entries(theme))
    element.style.setProperty(name, value);
};

/**
 * Keeps the theme act (Journey.astro) on the visitor's source color and mode: each step is painted with the colors that the engine
 * computes for it, and the file shows the color it was given.
 */
export function connectThemeAct(frame: HTMLElement): () => void {
  const current = (): ThemeMode => {
    const { sourceColor, isDark = true } = themeConfigStore.get();
    return { sourceColor: resolveSourceColor(sourceColor), isDark };
  };
  const steps = loadThemeSteps(current());
  let connected = true;

  const apply = async () => {
    const colorsOf = await steps;
    if (!connected) return;
    const mode = current();
    const colors = colorsOf(mode);
    const each = (attribute: string, write: (element: HTMLElement) => void) =>
      frame.querySelectorAll<HTMLElement>(`[${attribute}]`).forEach(write);

    each('data-theme-step', (element) =>
      paint(element, colors[element.dataset.themeStep as ThemeStepId]),
    );
    each('data-theme-source', (element) => {
      element.textContent = mode.sourceColor.hex.toUpperCase();
    });
  };

  const unsubscribe = themeConfigStore.subscribe(() => void apply());
  return () => {
    connected = false;
    unsubscribe();
  };
}

import type { DividerProps } from '../interfaces/divider.interface.js';
import type { MenuPurpose } from '../interfaces/menu.interface.js';

export interface DividerSemantics {
  role?: 'presentation';
  ariaOrientation?: 'vertical';
}

/**
 * What a divider says to assistive technologies. An `<hr>` is a separator, horizontal unless it says otherwise. The options of
 * a selection menu are a `listbox`, which can hold only options and groups of them: there, the line is only drawn.
 */
export function getDividerSemantics({
  orientation,
  menuPurpose,
}: {
  orientation: DividerProps['orientation'];
  /** The purpose of the menu around the divider, if there is one. */
  menuPurpose?: MenuPurpose;
}): DividerSemantics {
  if (menuPurpose === 'selection') return { role: 'presentation' };
  return orientation === 'vertical' ? { ariaOrientation: 'vertical' } : {};
}

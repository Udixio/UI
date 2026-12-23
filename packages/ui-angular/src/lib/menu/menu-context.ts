import { InjectionToken } from '@angular/core';
import type { MenuPurpose, MenuVariant } from '@udixio/core';

export interface MenuContext {
  purpose(): MenuPurpose;
  variant(): MenuVariant;
}

/** A component that renders a Menu around the content projected into itself. */
export interface MenuContentHost {
  /** Whether the projected content holds a MenuGroup of the rendered Menu. */
  hasGroups(): boolean;
}

export const MENU_CONTEXT = new InjectionToken<MenuContext>('MENU_CONTEXT');

/**
 * Tells the Menu of a component's own template about the groups it cannot query: they are the content of that component,
 * not of the Menu. Provide it with `viewProviders`, so that a Menu in the projected content does not see it.
 */
export const MENU_CONTENT_HOST = new InjectionToken<MenuContentHost>(
  'MENU_CONTENT_HOST',
);

import { InjectionToken } from '@angular/core';
import type { TabPanelPresence } from '@udixio/core/dom';

export interface TabPanelsContext {
  /** This panel's position among `udx-tab-panel` siblings, or `undefined` if untracked. */
  indexOf(panel: object): number | undefined;
  /** What the panel at `index` shows now: reactive, so a panel re-renders when its presence changes. */
  presenceOf(index: number | undefined): TabPanelPresence;
}

export const TAB_PANELS_CONTEXT = new InjectionToken<TabPanelsContext>(
  'TAB_PANELS_CONTEXT',
);

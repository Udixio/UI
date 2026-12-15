import type {
  ClassNameComponent,
  ElementClasses,
  TabsInterface,
  TabsVariant,
} from '@udixio/core';
import type { HTMLAttributes } from 'svelte/elements';
import type { Snippet } from 'svelte';

type ForwardedAttributes = Omit<
  HTMLAttributes<HTMLDivElement>,
  keyof TabsInterface['props'] | 'class' | 'children' | 'onkeydown'
>;
type SharedTabsProps = TabsInterface['props'];

/**
 * Tabs organize content across different screens and views.
 * @status beta
 * @category Navigation
 * @devx Use `selectedTab`/`onSelectedTabChange` for controlled selection, or `defaultSelectedTab` for uncontrolled use. A TabGroup shares the selection with TabPanels. With `scrollable`, the tabs scroll sideways when they overflow, the selected tab is centred, and the edges fade; a fine pointer also gets scroll buttons on the side that hides tabs.
 * @a11y Renders a tablist with roving tabindex and a shared sliding indicator. The scroll buttons stay out of the tab order and the accessibility tree.
 * @limitations Horizontal orientation only.
 */
export interface SvelteTabsProps extends SharedTabsProps, ForwardedAttributes {
  /** Classes merged onto the tab row, which holds the tablist and its scroll buttons. */
  class?: string;
  /** State-aware classes for the row, the tablist, the indicator and the scroll buttons. */
  classes?: ElementClasses<TabsInterface> | ClassNameComponent<TabsInterface>;
  children?: Snippet;
  variant?: TabsVariant;
  selectedTab?: number | null;
  defaultSelectedTab?: number | null;
  /** Notifies an accepted selected-tab transition. */
  onSelectedTabChange?: (index: number | null) => void;
  /** Notifies the selected tab with its resolved index and metadata. */
  onTabSelected?: (event: {
    index: number;
    label?: string;
    icon?: unknown;
  }) => void;
  /** Native keydown handler for tab navigation. */
  onkeydown?: (event: KeyboardEvent) => void;
}

export type TabsVariant = 'primary' | 'secondary';

type Props = {
  /** Visual style: `primary` (icon above label) or `secondary` (icon beside label). */
  variant?: TabsVariant;
  /** Lets the tabs scroll horizontally and centres the selected tab. When they overflow, their edges fade and, with a fine pointer, scroll buttons appear on the side that hides tabs. */
  scrollable?: boolean;
  /** Controlled index of the selected tab. */
  selectedTab?: number | null;
  /** Index selected on mount when the tab list is uncontrolled. */
  defaultSelectedTab?: number | null;
};

export type TabsStates = {
  /** Resolved selected index (controlled prop, TabGroup context, or uncontrolled state). */
  selectedIndex: number | null;
};

/** `tabs` is the row (the default element), `viewport` the scrolling tab list inside it, and `scrollButtonStart`/`scrollButtonEnd` the buttons on its sides. */
type Elements = [
  'tabs',
  'viewport',
  'indicator',
  'scrollButtonStart',
  'scrollButtonEnd',
];

/**
 * Tabs organize content across different screens and views.
 */
export interface TabsInterface {
  type: 'div';
  props: Props;
  states: TabsStates;
  elements: Elements;
}

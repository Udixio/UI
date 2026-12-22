import { Icon } from '../icon';
import type { ComponentMotion } from './motion.interface';

export type SideSheetVariant = 'standard' | 'modal';

/**
 * `start` and `end` follow the reading direction: `end` is the right edge in a left-to-right page and the left edge in a
 * right-to-left one. `left` and `right` are physical edges, the same in both.
 */
export type SideSheetPosition = 'start' | 'end' | 'left' | 'right';

/**
 * Side sheets show secondary content anchored to the side of the screen.
 */
export interface SideSheetProps {
  /** Rendering mode: `'standard'` for persistent layout chrome, `'modal'` for a dismissible overlay. */
  variant?: SideSheetVariant;
  /** Headline displayed in the side sheet header. */
  title?: string;
  /**
   * Edge of the screen the panel is anchored to. `start` and `end` follow the reading direction; `left` and `right` do not.
   * @default 'end'
   */
  position?: SideSheetPosition;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Icon for the built-in close button. */
  closeIcon?: Icon;
  /**
   * Accessible name (and tooltip) of the built-in close button. Defaults to the `sideSheet` messages of the locale
   * provider: `Close <title>`, or `Close` without a title, in English.
   */
  closeLabel?: string;
  /**
   * Show the trailing divider. Defaults to `true` for the standard variant.
   * Ignored for `variant="modal"`, which never renders a divider.
   */
  divider?: boolean;
  /**
   * The motion of the open/close width; the backdrop fades on its own effects spring. Shared by every framework.
   * Defaults to the default spatial spring.
   */
  motion?: ComponentMotion;
}

export type SideSheetStates = {
  /** Computed open state (controlled value or internal state). */
  isOpen: boolean;
};

type Elements = [
  'sideSheet',
  'container',
  'title',
  'content',
  'header',
  'closeButton',
  'divider',
  'overlay',
];

export interface SideSheetInterface {
  type: 'div';
  props: SideSheetProps;
  states: SideSheetStates;
  elements: Elements;
}

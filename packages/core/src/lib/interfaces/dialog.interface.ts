import type { Icon } from '../icon';
import type { ComponentMotion } from './motion.interface';

export type DialogVariant = 'basic' | 'full-screen';

export type DialogRole = 'dialog' | 'alertdialog';

/**
 * Dialogs interrupt people with a decision, a message or a short task, above the rest of the page.
 */
export interface DialogProps {
  /** `'basic'` floats a small surface above a scrim; `'full-screen'` covers the whole screen, for a task with several steps. */
  variant?: DialogVariant;
  /** Headline of the dialog, which also names it for assistive technology. */
  title: string;
  /** Sentence shown under the headline and announced with it. */
  supportingText?: string;
  /** Icon above the headline of a basic dialog. Ignored by the full-screen variant. */
  icon?: Icon;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. Defaults to `false`. */
  defaultOpen?: boolean;
  /**
   * Whether Escape and a press on the scrim ask the dialog to close. Set it to `false` when the person has to choose one
   * of the actions. Defaults to `true`.
   */
  dismissible?: boolean;
  /** `'alertdialog'` announces an urgent message that needs an answer, such as a destructive confirmation. */
  role?: DialogRole;
  /** Icon of the close button of the full-screen variant. */
  closeIcon?: Icon;
  /**
   * Accessible name (and tooltip) of the close button of the full-screen variant. Defaults to the `dialog`
   * message of the locale provider: `Close <title>`, in English.
   */
  closeLabel?: string;
  /**
   * The motion of the surface's travel; its opacity and the scrim fade on an effects spring. Shared by every framework.
   * Defaults to the default spatial spring for a basic dialog, and to the slow effects spring for a full-screen one.
   */
  motion?: ComponentMotion;
}

export interface DialogStates {
  /** Computed open state (controlled value or internal state). */
  isOpen: boolean;
  /** Whether the dialog renders actions. */
  hasActions: boolean;
}

export interface DialogInterface {
  type: 'div';
  props: DialogProps;
  states: DialogStates;
  elements: [
    'dialog',
    'viewport',
    'overlay',
    'header',
    'icon',
    'title',
    'closeButton',
    'content',
    'supportingText',
    'actions',
  ];
}

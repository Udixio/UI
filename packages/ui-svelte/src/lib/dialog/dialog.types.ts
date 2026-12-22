import type {
  ClassNameComponent,
  DialogInterface,
  DialogProps,
  ElementClasses,
} from '@udixio/core';
import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

type ForwardedAttributes = Omit<
  HTMLAttributes<HTMLDivElement>,
  | keyof DialogProps
  | 'aria-labelledby'
  | 'aria-modal'
  | 'children'
  | 'class'
  | 'style'
>;

/**
 * Dialogs interrupt people with a decision, a message or a short task, above the rest of the page.
 *
 * @status beta
 * @category Communication
 * @devx
 * - `open` is bindable (`bind:open`); `defaultOpen` initializes uncontrolled use.
 * - The `actions` snippet takes the buttons, as `<Button variant="text" size="small">`: the size Material 3 gives them. Each one
 *   closes the dialog itself, by setting `open` to `false`.
 * - It moves to `document.body`, or to `container`. Its content is mounted while it is open and until its exit has played:
 *   nothing is rendered on the server, nor while it is closed.
 * - `motion` picks the timing of the surface's travel; it is read as the dialog opens.
 * @a11y
 * - Exposes `role="dialog"` (or `alertdialog`) and `aria-modal`, named by `title` and described by `supportingText`.
 * - Every other child of the portal target is inert and the page does not scroll while it is open. The focus moves to the
 *   element with `autofocus`, else to the first focusable one, and returns to the element that had it as the dialog closes.
 * - Escape and a press on the scrim close it, unless `dismissible` is `false`.
 * - It opens and closes at once under reduced motion.
 * @limitations
 * - `title` is plain text; put richer content in `children`.
 * - `icon` is ignored by the full-screen variant, and `closeIcon` and `closeLabel` by the basic one.
 */
export interface SvelteDialogProps extends DialogProps, ForwardedAttributes {
  /** Classes applied to the dialog surface, merged with the component's own classes. */
  class?: string;
  /** Inline styles applied to the dialog surface. */
  style?: string;
  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  classes?:
    ElementClasses<DialogInterface> | ClassNameComponent<DialogInterface>;
  /** Content of the dialog, under its supporting text. It scrolls when it is taller than the screen. */
  children?: Snippet;
  /** Buttons of the dialog: at the bottom of a basic dialog, at the end of the header of a full-screen one. */
  actions?: Snippet;
  /** Notifies an accepted open-state request. */
  onOpenChange?: (open: boolean) => void;
  /** Portal target. Defaults to `document.body`. */
  container?: Element | null;
}

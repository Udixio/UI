import type {
  ChipInterface,
  ChipProps,
  ClassNameComponent,
  ElementClasses,
} from '@udixio/core';
import type {
  HTMLAnchorAttributes,
  HTMLAttributes,
  HTMLButtonAttributes,
} from 'svelte/elements';
import type { Snippet } from 'svelte';
import type { EitherProps } from '../utils/either-props.types';

type CommonForwardedAttributes = Omit<
  HTMLAttributes<HTMLElement>,
  | keyof ChipProps
  | 'class'
  | 'children'
  | 'style'
  | 'contenteditable'
  | 'draggable'
  | 'onclick'
  | 'onfocus'
  | 'onblur'
  | 'onkeydown'
  | 'ondblclick'
  | 'ondragstart'
  | 'ondragend'
>;

type ChipEventProps = {
  /** Native click handler. */
  onclick?: (event: MouseEvent & { currentTarget: EventTarget & (HTMLButtonElement | HTMLAnchorElement) }) => void;
  /** Native focus handler. */
  onfocus?: (event: FocusEvent) => void;
  /** Native blur handler. */
  onblur?: (event: FocusEvent) => void;
  /** Native key handler. */
  onkeydown?: (event: KeyboardEvent) => void;
  /** Native double-click handler. */
  ondblclick?: (event: MouseEvent) => void;
  /** Native drag-start handler. */
  ondragstart?: (event: DragEvent) => void;
  /** Native drag-end handler. */
  ondragend?: (event: DragEvent) => void;
};

type SvelteChipCommonProps = Omit<ChipProps, 'href'> &
  CommonForwardedAttributes &
  ChipEventProps & {
    /** String class merged onto the root element. */
    class?: string;
    /** Inline style merged onto the root element. */
    style?: string;
    /** State-aware classes for the component's internal elements. */
    classes?: ElementClasses<ChipInterface> | ClassNameComponent<ChipInterface>;
    /** String or snippet content used instead of `label`. */
    children?: Snippet;
  };

type ButtonForwardedAttributes = Omit<
  HTMLButtonAttributes,
  | keyof SvelteChipCommonProps
  | 'class'
  | 'children'
  | 'style'
  | 'contenteditable'
  | 'draggable'
  | 'form'
>;

type LinkForwardedAttributes = Omit<
  HTMLAnchorAttributes,
  | keyof SvelteChipCommonProps
  | 'class'
  | 'children'
  | 'style'
  | 'contenteditable'
  | 'draggable'
  | 'href'
  | 'target'
  | 'rel'
  | 'form'
>;

type SvelteChipActionProps = SvelteChipCommonProps &
  ButtonForwardedAttributes & {
    href?: undefined;
    target?: undefined;
    rel?: undefined;
    /** Id of an external `<form>` associated with the native button. */
    form?: HTMLButtonAttributes['form'];
  };

type SvelteChipLinkProps = SvelteChipCommonProps &
  LinkForwardedAttributes & {
    /** Navigation destination; switches the native element from button to link. */
    href: string;
    /** Native link browsing-context target. */
    target?: HTMLAnchorAttributes['target'];
    /** Native link relationship tokens. */
    rel?: string;
    /** Button-only attributes are not valid on a navigation link. */
    form?: never;
  };

/**
 * A compact action, link, editable value, or selectable option.
 *
 * @status beta
 * @category Action
 * @devx
 * - `selected` is bindable; `defaultSelected` initializes uncontrolled usage.
 * - `editable` enables inline label editing and `onEditCommit` receives the trimmed value.
 * @a11y
 * - Uses native button or link semantics and exposes `aria-pressed` only in selection mode.
 * - With `onRemove`, a remove button named by the `chips.remove` message follows the chip, out of the tab order; Backspace and Delete also request the removal.
 * - F2 edits an editable chip, and so does Enter when it does not select it. The focus returns to the chip after the edition.
 * @limitations
 * - A press that focuses an editable chip starts its edition after a one-second delay, unless the chip is selectable.
 * - `class`, `style` and the native attributes go to the chip: a class that places it in its parent (`flex-1`, `ms-auto`) goes to the `removable` element, around a chip and its remove button.
 */
export type SvelteChipProps = EitherProps<
  SvelteChipActionProps,
  SvelteChipLinkProps
>;

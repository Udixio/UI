import { createAnchorPositionerController } from './anchor-positioner.js';
import { showContextMenuPopover } from './menu.js';
import { createMenuTransitionController } from './menu-motion.js';

export interface SelectControllerOptions {
  /** The field: the list opens under it, or above it in the lower half of the viewport, and is at least as wide. */
  field: HTMLElement;
  /** The button with `role="combobox"`, inside the field. */
  trigger: HTMLElement;
  /**
   * The hidden form control. It only has the focus when the browser reports that it is not valid, and keeps it then, since
   * the message goes away with the focus: a key moves the focus to the button, and does there what it does on the button.
   */
  control: HTMLElement;
  isOpen: () => boolean;
  /** Asks the adapter to open or close the list. */
  onOpenChange: (open: boolean) => void;
}

export interface SelectController {
  /**
   * Connects the popup once the adapter has rendered it: a `popover="manual"` element around the `role="listbox"` surface.
   * `onExited` runs once a close has played, for the adapter to remove the popup: never while the event that closed it is
   * still on its way, since the listeners above the popup have to receive it. Returns what disconnects it.
   */
  connectPopup(popup: HTMLElement, onExited: () => void): () => void;
  /** Applies the open state to the connected popup. Call it after each render that changed the state. */
  setOpen(open: boolean): void;
  destroy(): void;
}

interface ConnectedPopup {
  readonly element: HTMLElement;
  readonly list: HTMLElement;
  setOpen(open: boolean): void;
}

/** Which option takes the focus as the list opens. */
type InitialOption = 'selected' | 'first' | 'last' | { startsWith: string };

let nextListId = 0;

const enabledOptions = (list: HTMLElement) =>
  Array.from(
    list.querySelectorAll<HTMLElement>('[role="option"]:not(:disabled)'),
  );

function findInitialOption(
  list: HTMLElement,
  initial: InitialOption,
): HTMLElement | undefined {
  const options = enabledOptions(list);
  if (initial === 'last') return options.at(-1);
  if (initial === 'first') return options[0];
  const match =
    initial === 'selected'
      ? options.find(
          (option) => option.getAttribute('aria-selected') === 'true',
        )
      : options.find((option) =>
          option.textContent
            ?.trim()
            .toLocaleLowerCase()
            .startsWith(initial.startsWith),
        );
  return match ?? options[0];
}

/** The option a key opens the list on, or `undefined` for a key that does not open it. */
function initialOptionOf(event: KeyboardEvent): InitialOption | undefined {
  if (event.ctrlKey || event.metaKey) return undefined;
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      return 'selected';
    case 'Home':
      return 'first';
    case 'End':
      return 'last';
    // Enter and Space press the button, which opens the list through its click.
    case ' ':
      return undefined;
  }
  return event.key.length === 1 && !event.altKey
    ? { startsWith: event.key.toLocaleLowerCase() }
    : undefined;
}

/**
 * Connects the behaviour of a select, shared by every adapter: a button that opens a list of options. The arrow keys, Home,
 * End and a letter open the list on an option, and the focus moves there; the `Menu` that renders the list then owns the
 * keys that move among the options. The list closes when an option is activated, and on Escape, Tab, or a press or a
 * focus elsewhere. The focus returns to the button, unless it left for another element.
 *
 * The popup is shown in the top layer, so it stays where it is in the DOM: it keeps the theme of its field, is not cut by
 * an ancestor, and belongs to the dialog that holds the field.
 */
export function createSelectController({
  field,
  trigger,
  control,
  isOpen,
  onOpenChange,
}: SelectControllerOptions): SelectController {
  const ownerDocument = field.ownerDocument;
  let initial: InitialOption = 'selected';
  let connected: ConnectedPopup | undefined;

  const close = () => {
    if (isOpen()) onOpenChange(false);
  };
  const isInside = (target: EventTarget | null) =>
    field.contains(target as Node | null) ||
    !!connected?.element.contains(target as Node | null);

  const handleTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isOpen()) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const option = initialOptionOf(event);
    if (option === undefined || isOpen()) return;
    event.preventDefault();
    initial = option;
    onOpenChange(true);
  };
  /**
   * Lets the browser move the focus from the button to the field after or before it, which it does once the key event has
   * been handled: the list is inert until then, since the adapter may render the close later than that.
   */
  const leaveFromTrigger = () => {
    const popup = connected?.element;
    trigger.focus();
    close();
    if (!popup) return;
    popup.inert = true;
    setTimeout(() => {
      popup.inert = !isOpen();
    });
  };
  const handlePopupKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      // A dialog that holds the field stays open.
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      leaveFromTrigger();
    }
  };
  const handlePopupClick = (event: MouseEvent) => {
    const option = (event.target as Element).closest('[role="option"]');
    if (option && !option.matches(':disabled')) close();
  };
  const handlePopupFocusOut = (event: FocusEvent) => {
    if (event.relatedTarget && !isInside(event.relatedTarget)) close();
  };
  const handlePointerDown = (event: PointerEvent) => {
    if (!isInside(event.target)) close();
  };

  const handleControlKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Tab') return;
    trigger.focus();
    handleTriggerKeyDown(event);
    // Enter and Space open the list too: the button did not receive them.
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onOpenChange(true);
  };

  trigger.addEventListener('keydown', handleTriggerKeyDown);
  control.addEventListener('keydown', handleControlKeyDown);
  ownerDocument.addEventListener('pointerdown', handlePointerDown, true);

  return {
    connectPopup(popup, onExited) {
      const list = popup.querySelector<HTMLElement>('[role="listbox"]');
      if (!list) return () => undefined;
      list.id ||= `udx-select-list-${nextListId++}`;
      popup.style.inset = 'auto';
      popup.style.minWidth = `${field.offsetWidth}px`;
      showContextMenuPopover(popup);
      const positioner = createAnchorPositionerController({
        anchor: field,
        floating: popup,
        position: () => 'auto',
        inheritThemeScope: false,
      });
      let removal: ReturnType<typeof setTimeout> | undefined;
      const transition = createMenuTransitionController({
        menu: list,
        anchor: field,
        // Under reduced motion the exit ends within the click on the option.
        onExited: () => {
          removal = setTimeout(onExited);
        },
      });
      popup.addEventListener('keydown', handlePopupKeyDown);
      popup.addEventListener('click', handlePopupClick);
      popup.addEventListener('focusout', handlePopupFocusOut);

      const current: ConnectedPopup = {
        element: popup,
        list,
        setOpen: (open) => {
          clearTimeout(removal);
          transition.setOpen(open);
        },
      };
      connected = current;

      return () => {
        clearTimeout(removal);
        popup.removeEventListener('keydown', handlePopupKeyDown);
        popup.removeEventListener('click', handlePopupClick);
        popup.removeEventListener('focusout', handlePopupFocusOut);
        transition.destroy();
        positioner.destroy();
        trigger.removeAttribute('aria-controls');
        if (connected === current) connected = undefined;
      };
    },
    setOpen(open) {
      if (!connected) return;
      const { element, list } = connected;
      connected.setOpen(open);
      element.inert = !open;
      if (open) {
        trigger.setAttribute('aria-controls', list.id);
        findInitialOption(list, initial)?.focus();
        initial = 'selected';
        return;
      }
      trigger.removeAttribute('aria-controls');
      // An inert popup may have dropped the focus to the page already.
      const active = ownerDocument.activeElement;
      if (element.contains(active) || active === ownerDocument.body) {
        trigger.focus({ preventScroll: true });
      }
    },
    destroy() {
      trigger.removeEventListener('keydown', handleTriggerKeyDown);
      control.removeEventListener('keydown', handleControlKeyDown);
      ownerDocument.removeEventListener('pointerdown', handlePointerDown, true);
    },
  };
}

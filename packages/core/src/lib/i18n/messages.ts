/**
 * Every text the components write themselves, by component: accessible names of built-in buttons, placeholders, and role
 * descriptions. They are plain strings, so a catalogue can be a JSON file and can cross the server/client boundary; a name in braces
 * is replaced by the value the component gives it.
 */
export interface UdixioMessages {
  carousel: {
    /** What a screen reader calls the carousel, in place of "region". */
    roleDescription: string;
    /** What a screen reader calls one item, in place of "group". */
    slideRoleDescription: string;
    /** Accessible name of one item: `{position}` of `{total}`. */
    slideLabel: string;
  };
  chips: {
    /** Accessible name of a chip set without a `label`. */
    label: string;
    /** Accessible name of the field that adds a chip; `{label}` is the name of the chip set. */
    add: string;
    /** Accessible name of the button that removes a chip; `{label}` is the label of the chip. */
    remove: string;
  };
  datePicker: {
    previousMonth: string;
    nextMonth: string;
    /** Accessible name of the header button that goes from the days to the months. */
    chooseMonth: string;
    /** Accessible name of the header button that goes from the days to the years. */
    chooseYear: string;
  };
  dialog: {
    /** Accessible name of the close button of a full-screen dialog; `{title}` is its headline. */
    close: string;
  };
  fabMenu: {
    /** Accessible name of the open trigger; `{label}` is the label of the menu. */
    close: string;
    /** Accessible name of the group of actions; `{label}` is the label of the menu. */
    actions: string;
  };
  navigationRail: {
    openMenu: string;
    closeMenu: string;
  };
  search: {
    placeholder: string;
    /** Accessible name of the results surface. */
    results: string;
    /** Accessible name of the button that empties the query. */
    clear: string;
  };
  sideSheet: {
    /** Accessible name of the close button of a sheet without a title. */
    close: string;
    /** Accessible name of the close button of a sheet with a `{title}`. */
    closeTitled: string;
  };
  snackbar: {
    close: string;
  };
  textField: {
    /** Accessible name of the calendar button of a date field. */
    chooseDate: string;
    /** The typed format of a date field: the order year, month, day is fixed, its letters are translated. */
    datePlaceholder: string;
    /** Accessible name of the arrow button of a select field. */
    showOptions: string;
    /** Accessible name of the list of a select field without a `label`. */
    options: string;
    /** The button that closes the calendar without changing the date. */
    cancel: string;
    /** The button that applies the date chosen in the calendar. */
    confirm: string;
  };
  toolbar: {
    /** Accessible name of the overflow button. */
    moreActions: string;
  };
}

/** A partial catalogue: a message that is left out keeps the text of the enclosing provider, or the English one. */
export type UdixioMessagesOverride = {
  readonly [Component in keyof UdixioMessages]?: Readonly<
    Partial<UdixioMessages[Component]>
  >;
};

/** The English texts, used where no provider gives another one. */
export const DEFAULT_MESSAGES: UdixioMessages = {
  carousel: {
    roleDescription: 'carousel',
    slideRoleDescription: 'slide',
    slideLabel: '{position} / {total}',
  },
  chips: { label: 'Chips', add: 'Add to {label}', remove: 'Remove {label}' },
  datePicker: {
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    chooseMonth: 'Choose month',
    chooseYear: 'Choose year',
  },
  dialog: { close: 'Close {title}' },
  fabMenu: { close: 'Close {label}', actions: '{label} actions' },
  navigationRail: { openMenu: 'Open menu', closeMenu: 'Close menu' },
  search: {
    placeholder: 'Search',
    results: 'Search suggestions',
    clear: 'Clear search',
  },
  sideSheet: { close: 'Close', closeTitled: 'Close {title}' },
  snackbar: { close: 'Close the snackbar' },
  textField: {
    chooseDate: 'Choose date',
    datePlaceholder: 'YYYY-MM-DD',
    showOptions: 'Show options',
    options: 'Options',
    cancel: 'Cancel',
    confirm: 'OK',
  },
  toolbar: { moreActions: 'More actions' },
};

/** Replaces each `{name}` of a message by its value; a name without a value is left as written, so a typo shows. */
export function formatMessage(
  message: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return message.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder,
  );
}

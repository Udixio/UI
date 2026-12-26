import type { Page } from '@playwright/test';

/** An example after an interaction: what a component only shows once it is used. */
export interface SceneState {
  scene: string;
  /** What the example shows then: the name of its reference image. */
  name: string;
  reach: (page: Page) => Promise<void>;
}

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const click = (name: string) => (page: Page) => button(page, name).click();

/** Focus as the keyboard gives it: `:focus-visible`, on the first control of the example. */
const focusFirst = (page: Page) => page.keyboard.press('Tab');

export const states: SceneState[] = [
  // Hover, focus and press: the state layer and the focus indicator.
  {
    scene: 'button-variants',
    name: 'hover',
    reach: (page) => button(page, 'Filled').hover(),
  },
  {
    scene: 'button-variants',
    name: 'pressed',
    reach: async (page) => {
      await button(page, 'Outlined').hover();
      await page.mouse.down();
    },
  },
  { scene: 'button-variants', name: 'focus', reach: focusFirst },
  {
    scene: 'icon-button-variants',
    name: 'hover',
    reach: (page) => button(page, 'Tonal').hover(),
  },
  { scene: 'icon-button-variants', name: 'focus', reach: focusFirst },
  { scene: 'card-actions', name: 'focus', reach: focusFirst },
  {
    scene: 'card-actions',
    name: 'hover',
    reach: (page) => page.getByText('Run an action').hover(),
  },
  { scene: 'chip-states', name: 'focus', reach: focusFirst },
  { scene: 'chip-states', name: 'selected', reach: click('Photos') },
  { scene: 'fab-variants', name: 'focus', reach: focusFirst },
  { scene: 'checkbox-states', name: 'focus', reach: focusFirst },
  {
    scene: 'checkbox-states',
    name: 'hover',
    reach: (page) => page.getByRole('checkbox').first().hover(),
  },
  { scene: 'radio-group-states', name: 'focus', reach: focusFirst },
  { scene: 'switch-states', name: 'focus', reach: focusFirst },
  {
    scene: 'switch-states',
    name: 'checked',
    reach: (page) => page.getByRole('switch').first().click(),
  },
  { scene: 'slider-basic', name: 'focus', reach: focusFirst },
  { scene: 'tabs-basic', name: 'focus', reach: focusFirst },
  {
    scene: 'tabs-basic',
    name: 'last-tab',
    reach: (page) => page.getByRole('tab', { name: 'Profile' }).click(),
  },
  {
    scene: 'date-picker-basic',
    name: 'hover-day',
    reach: (page) => page.getByText('18', { exact: true }).hover(),
  },
  { scene: 'text-field-variants', name: 'focus', reach: focusFirst },
  // The notch stays around the floating label, whatever the alignment of the text around the field.
  {
    scene: 'text-field-variants',
    name: 'focus-in-centred-text',
    reach: async (page) => {
      await page.addStyleTag({ content: 'body { text-align: center }' });
      await page.getByRole('textbox').last().focus();
    },
  },
  {
    scene: 'select-variants',
    name: 'in-centred-text',
    reach: async (page) => {
      await page.addStyleTag({ content: 'body { text-align: center }' });
    },
  },
  {
    scene: 'text-field-variants',
    name: 'filled-in',
    reach: async (page) => {
      await page.getByRole('textbox').first().fill('Ada');
      await page.getByRole('textbox').last().fill('Lovelace');
    },
  },

  // Surfaces that an interaction opens.
  {
    scene: 'select-options',
    name: 'open',
    reach: (page) => page.getByRole('combobox').click(),
  },
  { scene: 'text-field-date', name: 'open', reach: click('Choose date') },
  { scene: 'text-field-select', name: 'open', reach: click('Show options') },
  {
    scene: 'menu-select-field',
    name: 'open',
    reach: (page) => page.getByRole('combobox').click(),
  },
  {
    scene: 'menu-submenus',
    name: 'open',
    reach: (page) => page.getByRole('menuitem', { name: 'Share' }).click(),
  },
  {
    scene: 'context-menu',
    name: 'open',
    reach: (page) => button(page, 'Grouped actions').click({ button: 'right' }),
  },
  {
    scene: 'split-button-basic',
    name: 'open',
    reach: click('More report export options'),
  },
  { scene: 'fab-menu-primary', name: 'open', reach: click('Create') },
  {
    scene: 'toolbar-overflow',
    name: 'open',
    reach: click('More editing actions'),
  },
  {
    scene: 'search-basic',
    name: 'open',
    reach: (page) => page.getByRole('combobox').click(),
  },
  { scene: 'dialog-basic', name: 'open', reach: click('Delete the album') },
  { scene: 'dialog-alert', name: 'open', reach: click('Leave the page') },
  { scene: 'dialog-full-screen', name: 'open', reach: click('New event') },
  { scene: 'side-sheet-modal', name: 'open', reach: click('Open details') },
  { scene: 'snackbar-basic', name: 'open', reach: click('Send message') },
  { scene: 'tooltip-basic', name: 'open', reach: click('Click me') },
  {
    scene: 'tooltip-rich',
    name: 'open',
    reach: (page) => button(page, 'Rich tooltip').hover(),
  },
];

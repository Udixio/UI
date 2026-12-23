import type { Framework } from './frameworks';

const entries = (reason: string, scenes: string[]) =>
  Object.fromEntries(scenes.map((scene) => [scene, reason]));

/**
 * The examples that do not look the same as in React yet, and why. Each has its own reference images (`*.angular.png`,
 * `*.svelte.png`), so it is still protected against a regression.
 *
 * An entry is a defect to fix, not a setting: once the framework looks like React, a test asks to remove it.
 */
export const knownDifferences: Partial<
  Record<Framework, Record<string, string>>
> = {
  angular: {
    ...entries(
      'Chip: a selected chip keeps the start padding of a chip without an icon, and is 4px wider',
      ['chip-states', 'chips-list', 'search-results'],
    ),
    ...entries(
      'NavigationRail: the empty container of the FAB adds the gap of the header, and the items sit 4px lower',
      [
        'navigation-rail-alignment',
        'navigation-rail-basic',
        'navigation-rail-footer',
      ],
    ),
    ...entries(
      'Toolbar: the buttons are 40px instead of 48px, and an action without a variant has the wrong icon colour',
      [
        'toolbar-combined',
        'toolbar-custom-overflow',
        'toolbar-docked',
        'toolbar-floating',
        'toolbar-overflow',
        'toolbar-responsive',
        'toolbar-slots',
        'toolbar-vertical',
        'toolbar-vibrant',
      ],
    ),
    'context-menu':
      'ContextMenu: a menu with groups has a second padding and shadow around them',
    'menu-select-field':
      'TextField: the menu of a select field stops at 280px instead of taking the width of the field',
    ...entries(
      'The close button that takes the focus on opening does not show its tooltip',
      ['dialog-full-screen', 'side-sheet-modal'],
    ),
  },
  svelte: {
    ...entries(
      'NavigationRailItem: a label given as children is not rendered',
      [
        'navigation-rail-alignment',
        'navigation-rail-basic',
        'navigation-rail-footer',
      ],
    ),
    ...entries(
      'DatePicker: a space too many before the arrow of the month, 4px further',
      [
        'date-picker-basic',
        'date-picker-constraints',
        'date-picker-localization',
        'date-picker-range',
        'date-picker-uncontrolled',
        'locale-provider',
      ],
    ),
    'menu-select-field':
      'TextField: the menu of a select field is as wide as its options, centred, instead of taking the width of the field',
    'dialog-full-screen':
      'The close button that takes the focus on opening does not show its tooltip',
  },
};

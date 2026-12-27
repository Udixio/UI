/** The color roles of a theme, by family: what the engine draws from the palettes, and what a visitor may set one by one. */
export interface RoleGroup {
  label: string;
  /** The palette the roles are drawn from; `paletteOf` knows the exception. */
  palette: string;
  roles: string[];
}

const capitalize = (name: string) => name[0].toUpperCase() + name.slice(1);

/** The four roles of an accent palette. The engine gives them to a visitor's palette too. */
export const accentRoles = (palette: string) => [
  palette,
  `on${capitalize(palette)}`,
  `${palette}Container`,
  `on${capitalize(palette)}Container`,
];

export const ROLE_GROUPS: RoleGroup[] = [
  { label: 'Primary', palette: 'primary', roles: accentRoles('primary') },
  { label: 'Secondary', palette: 'secondary', roles: accentRoles('secondary') },
  { label: 'Tertiary', palette: 'tertiary', roles: accentRoles('tertiary') },
  { label: 'Error', palette: 'error', roles: accentRoles('error') },
  {
    label: 'Surfaces',
    palette: 'neutral',
    roles: [
      'surface',
      'surfaceDim',
      'surfaceBright',
      'surfaceContainerLowest',
      'surfaceContainerLow',
      'surfaceContainer',
      'surfaceContainerHigh',
      'surfaceContainerHighest',
    ],
  },
  {
    label: 'Texts and outlines',
    palette: 'neutral',
    roles: ['onSurface', 'onSurfaceVariant', 'outline', 'outlineVariant'],
  },
  {
    label: 'Inverse',
    palette: 'neutral',
    roles: ['inverseSurface', 'inverseOnSurface', 'inversePrimary'],
  },
];

/** The palette a role of a group is drawn from. */
export const paletteOf = (role: string, group: RoleGroup) =>
  role === 'inversePrimary' ? 'primary' : group.palette;

/** The groups of a theme with the visitor's own palettes. */
export const roleGroupsOf = (ownPalettes: readonly { name: string }[]) => [
  ...ROLE_GROUPS,
  ...ownPalettes.map(({ name }) => ({
    label: name,
    palette: name,
    roles: accentRoles(name),
  })),
];

/** The CSS variable the theme gives a role: `--color-surface-container-high`. */
export const roleVariable = (role: string) =>
  `--color-${role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

/** A name of the theme or of a component as people read it: `surfaceContainerHigh` is "Surface container high", `headline-large` "Headline large". */
export const readableName = (name: string) =>
  capitalize(
    name
      .replace(/\B[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)
      .replaceAll('-', ' '),
  );

/** Names the engine or the site already use for something else. */
const RESERVED_NAMES = new Set([
  'neutral',
  'background',
  'surfaceVariant',
  'surfaceTint',
  ...ROLE_GROUPS.flatMap(({ palette, roles }) => [palette, ...roles]),
]);
const NAME_LENGTH_MAX = 20;

/** Whether a palette can have this name: it becomes a key of the file, and the start of its CSS variables. */
export const isPaletteName = (name: string) =>
  name.length <= NAME_LENGTH_MAX &&
  /^[a-z][a-z0-9]*(?:[A-Z][a-z0-9]+)*$/.test(name) &&
  !/^on[A-Z]|Container$/.test(name) &&
  !RESERVED_NAMES.has(name) &&
  // `constructor`, `toString`…: every object has them already.
  !(name in Object.prototype);

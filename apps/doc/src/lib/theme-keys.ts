import { roleVariable } from './theme-roles.ts';

/** The utilities that paint with a role, and the property each one sets. */
const PAINTED_PROPERTIES = {
  bg: 'background-color',
  text: 'color',
  fill: 'fill',
  border: 'border-top-color',
} as const;
type Utility = keyof typeof PAINTED_PROPERTIES;
export type PaintedProperty = (typeof PAINTED_PROPERTIES)[Utility];

export interface PaintedRole {
  role: string;
  property: PaintedProperty;
}

const UTILITY = new RegExp(
  `(?:^|:)(${Object.keys(PAINTED_PROPERTIES).join('|')})-([a-z][a-z0-9-]*)$`,
);

/** The theme's name of each role, by the name its CSS variable has. */
const rolesByVariable = (roles: readonly string[]) =>
  new Map(roles.map((role) => [roleVariable(role), role]));

/** The roles the classes of an element may paint it with. A class behind a variant (`hover:…`) counts too: whether it applies is for the browser to say. */
export const paintedRolesOf = (
  classes: Iterable<string>,
  roles: readonly string[],
): PaintedRole[] => {
  const byVariable = rolesByVariable(roles);
  return [...classes].flatMap((name) => {
    const [, utility, value] = UTILITY.exec(name) ?? [];
    const role = byVariable.get(`--color-${value}`);
    return role
      ? [{ role, property: PAINTED_PROPERTIES[utility as Utility] }]
      : [];
  });
};

/** The roles an element gets from its `style` rather than from classes: those of a visitor's palettes have no utility. */
export const inlineRolesOf = (
  style: CSSStyleDeclaration,
  roles: readonly string[],
): PaintedRole[] => {
  const byVariable = rolesByVariable(roles);
  return Object.values(PAINTED_PROPERTIES).flatMap((property) => {
    const [, variable] =
      /^var\((--color-[\w-]+)\)$/.exec(style.getPropertyValue(property)) ?? [];
    const role = variable && byVariable.get(variable);
    return role ? [{ role, property }] : [];
  });
};

/** The text style the classes of an element set, as the theme names it: `title-medium`. */
export const textStyleOf = (classes: Iterable<string>): string | undefined => {
  for (const name of classes) {
    const [, style] =
      /^text-((?:display|headline|title|body|label)-(?:large|medium|small))$/.exec(
        name,
      ) ?? [];
    if (style) return style;
  }
  return undefined;
};

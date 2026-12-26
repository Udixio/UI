import { FONT_ROLES, type FontRole, fontRoleOf } from './theme-fonts.ts';
import { roleVariable } from './theme-roles.ts';

/** What an element takes from the theme: the name each colour role and each font has in `theme.config.ts`. */
export interface ThemeKeys {
  roles: string[];
  fonts: FontRole[];
}

/** The utilities that paint with a role, and the property each one sets. */
const PAINTED_PROPERTIES = {
  bg: 'background-color',
  text: 'color',
  fill: 'fill',
  stroke: 'stroke',
  border: 'border-top-color',
} as const;
type Utility = keyof typeof PAINTED_PROPERTIES;

export interface PaintedRole {
  role: string;
  /** When the class applies: at all times, while someone points at the element or uses it, or in another state only the browser knows. */
  when: 'always' | 'interaction' | 'state';
  property: (typeof PAINTED_PROPERTIES)[Utility];
}

const INTERACTION = /hover|focus|active/;
const UTILITY = new RegExp(
  `^(.*:)?(${Object.keys(PAINTED_PROPERTIES).join('|')})-([a-z][a-z0-9-]*)$`,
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
    const [, variant, utility, value] = UTILITY.exec(name) ?? [];
    const role = byVariable.get(`--color-${value}`);
    if (!role) return [];
    const when = !variant
      ? 'always'
      : INTERACTION.test(variant)
        ? 'interaction'
        : 'state';
    return [{ role, when, property: PAINTED_PROPERTIES[utility as Utility] }];
  });
};

/** The font the classes of an element write with, if they set a text style. */
export const fontRoleOfClasses = (classes: Iterable<string>) => {
  for (const name of classes) {
    const font = fontRoleOf(name.replace(/^text-/, ''));
    if (font) return font;
  }
  return undefined;
};

/** The roles an element gets from its `style` rather than from classes: those of a visitor's palettes have no utility. */
const inlineRolesOf = (
  element: Element,
  roles: readonly string[],
): PaintedRole[] => {
  if (!(element instanceof HTMLElement)) return [];
  const byVariable = rolesByVariable(roles);
  return Object.values(PAINTED_PROPERTIES).flatMap((property) => {
    const [, variable] =
      /^var\((--color-[\w-]+)\)$/.exec(
        element.style.getPropertyValue(property),
      ) ?? [];
    const role = variable && byVariable.get(variable);
    return role ? [{ role, when: 'always', property }] : [];
  });
};

/** Marks a part of a preview that is read on its own: the one around it leaves it out. */
export const PART_ATTRIBUTE = 'data-preview-part';

/** The elements a visitor sees in a part, without those of the parts inside it. */
function* visibleElements(part: Element): Generator<Element> {
  if (
    !part.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  )
    return;
  yield part;
  for (const child of part.children) {
    if (!child.hasAttribute(PART_ATTRIBUTE)) yield* visibleElements(child);
  }
}

/** Resolves the colours of the roles where `part` stands: a scene in dark mode has its own. */
const resolveRoles = (part: Element, roles: readonly string[]) => {
  const probe = document.createElement('span');
  // Beside the part, not in it: who follows the changes of the part does not see the probe.
  part.after(probe);
  const colors = new Map(
    roles.map((role) => {
      probe.style.color = `var(${roleVariable(role)})`;
      return [role, getComputedStyle(probe).color];
    }),
  );
  probe.remove();
  return colors;
};

/** Whether an element has a surface to paint: a bubble shrunk to nothing has none. */
const hasSurface = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0;
};

/** The roles an element is painted with now. Someone who points at it to know its colours may change them by doing so: the ones it has at rest are named too. */
const rolesOf = (
  element: Element,
  roles: readonly string[],
  colors: ReadonlyMap<string, string>,
) => {
  const style = getComputedStyle(element);
  const candidates = [
    ...paintedRolesOf(element.classList, roles),
    ...inlineRolesOf(element, roles),
  ];
  const applied = candidates.filter(
    ({ role, property }) =>
      style.getPropertyValue(property) === colors.get(role),
  );
  const atRest = candidates.filter(
    ({ when, property }) =>
      when === 'always' &&
      applied.some(
        (other) => other.when === 'interaction' && other.property === property,
      ),
  );
  return [...atRest, ...applied].map(({ role }) => role);
};

/** Reads on the page what a part takes from the theme in its current state, among the roles the theme has. */
export const readThemeKeys = (
  part: Element,
  roles: readonly string[],
): ThemeKeys => {
  const colors = resolveRoles(part, roles);
  const painted = [...visibleElements(part)].filter(hasSurface);
  const fonts = new Set(
    painted.map((element) => fontRoleOfClasses(element.classList)),
  );
  const used = new Set(
    painted.flatMap((element) => rolesOf(element, roles, colors)),
  );
  return {
    // In the order of the theme: a colour, then the one drawn on it.
    roles: roles.filter((role) => used.has(role)),
    fonts: FONT_ROLES.filter((role) => fonts.has(role)),
  };
};

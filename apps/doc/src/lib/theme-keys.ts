import { roleVariable } from './theme-roles.ts';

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

/** Gives `read` the colour of each role in a scene (one in dark mode has its own), and returns what it finds. */
const withColors = <Found>(
  scene: Element,
  read: (colorOf: (role: string) => string) => Found,
): Found => {
  const probe = document.createElement('span');
  const colors = new Map<string, string>();
  // In the scene, but in none of its parts: who follows the changes of a part does not see the probe.
  scene.append(probe);
  try {
    return read((role) => {
      const known = colors.get(role);
      if (known) return known;
      probe.style.color = `var(${roleVariable(role)})`;
      const { color } = getComputedStyle(probe);
      colors.set(role, color);
      return color;
    });
  } finally {
    probe.remove();
  }
};

const candidatesOf = (element: Element, roles: readonly string[]) => [
  ...paintedRolesOf(element.classList, roles),
  ...inlineRolesOf(element, roles),
];

/** Among the roles an element may be painted with, those it is painted with now. */
const appliedOf = (
  element: Element,
  candidates: PaintedRole[],
  colorOf: (role: string) => string,
) => {
  const style = getComputedStyle(element);
  return candidates.filter(
    ({ role, property }) => style.getPropertyValue(property) === colorOf(role),
  );
};

/** Whether an element has a surface to paint: a bubble shrunk to nothing has none. */
const hasSurface = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0;
};

/** The roles a part is drawn with in its current state, in the order of the theme. Someone who points at a part may change it by doing so: the roles it has at rest are given too. */
export const rolesOfPart = (
  scene: Element,
  part: Element,
  roles: readonly string[],
): string[] =>
  withColors(scene, (colorOf) => {
    const used = new Set<string>();
    for (const element of visibleElements(part)) {
      if (!hasSurface(element)) continue;
      const candidates = candidatesOf(element, roles);
      const applied = appliedOf(element, candidates, colorOf);
      const atRest = candidates.filter(
        ({ when, property }) =>
          when === 'always' &&
          applied.some(
            (other) =>
              other.when === 'interaction' && other.property === property,
          ),
      );
      for (const { role } of [...applied, ...atRest]) used.add(role);
    }
    return roles.filter((role) => used.has(role));
  });

/** The properties that paint a ground. Texts, icons and lines are drawn on it: too thin to point at, they are named with their part. */
const GROUND_PROPERTIES: ReadonlySet<string> = new Set([
  PAINTED_PROPERTIES.bg,
  PAINTED_PROPERTIES.fill,
]);
/** Below this size, a ground is a dot on another one. */
const GROUND_SIZE_MIN = 8;

const groundCandidatesOf = (element: Element, roles: readonly string[]) => {
  const { width, height } = element.getBoundingClientRect();
  return Math.max(width, height) < GROUND_SIZE_MIN
    ? []
    : candidatesOf(element, roles).filter(({ property }) =>
        GROUND_PROPERTIES.has(property),
      );
};

export interface Point {
  x: number;
  y: number;
}

/** A corner radius in pixels, which never goes past the middle of the box. */
const cornerOf = (radius: string, width: number, height: number) => {
  const value = Number.parseFloat(radius) || 0;
  const most = Math.min(width, height) / 2;
  return Math.min(radius.includes('%') ? (value / 100) * width : value, most);
};

/** Whether an element's box has the point, its round corners left out. */
const isInBox = (element: Element, { x, y }: Point) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const [toRight, toBottom] = [x - left, y - top];
  if (toRight < 0 || toBottom < 0 || toRight > width || toBottom > height)
    return false;
  const style = getComputedStyle(element);
  const isLeft = toRight < width / 2;
  const isTop = toBottom < height / 2;
  const radius = cornerOf(
    style.getPropertyValue(
      `border-${isTop ? 'top' : 'bottom'}-${isLeft ? 'left' : 'right'}-radius`,
    ),
    width,
    height,
  );
  const across = radius - (isLeft ? toRight : width - toRight);
  const down = radius - (isTop ? toBottom : height - toBottom);
  return across <= 0 || down <= 0 || Math.hypot(across, down) <= radius;
};

/** Whether an element paints at the point: a drawing does inside its shapes only. */
const paintsAt = (element: Element, point: Point) => {
  if (!(element instanceof SVGSVGElement)) return true;
  return [...element.querySelectorAll('path')].some((shape) => {
    const matrix = shape.getScreenCTM();
    return (
      !!matrix &&
      shape.isPointInFill(
        new DOMPoint(point.x, point.y).matrixTransform(matrix.inverse()),
      )
    );
  });
};

/** The elements that paint a ground at the point, from the one behind to the one in front. The parts of a preview are stacked in the order they are written. */
function* groundsAt(
  element: Element,
  point: Point,
  roles: readonly string[],
): Generator<[Element, PaintedRole[]]> {
  if (
    !element.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
    })
  )
    return;
  const isInside = isInBox(element, point);
  if (!isInside && getComputedStyle(element).overflowX !== 'visible') return;
  const candidates = isInside ? groundCandidatesOf(element, roles) : [];
  if (candidates.length > 0 && paintsAt(element, point))
    yield [element, candidates];
  for (const child of element.children) yield* groundsAt(child, point, roles);
}

/** The role of the ground a visitor sees at a point of a scene, or null while it changes colour. */
export const groundAt = (
  scene: Element,
  point: Point,
  roles: readonly string[],
): string | null => {
  const front = [...groundsAt(scene, point, roles)].at(-1);
  if (!front) return null;
  return withColors(
    scene,
    (colorOf) => appliedOf(...front, colorOf)[0]?.role ?? null,
  );
};

/** The role of a part's own ground, or of what is behind a part that has none. */
export const groundOfPart = (
  scene: Element,
  part: Element,
  roles: readonly string[],
): string | null => {
  const own = withColors(scene, (colorOf) => {
    for (const element of visibleElements(part)) {
      const candidates = groundCandidatesOf(element, roles);
      const [applied] = appliedOf(element, candidates, colorOf);
      if (applied) return applied.role;
    }
    return null;
  });
  if (own) return own;
  const { left, top, width, height } = part.getBoundingClientRect();
  return groundAt(scene, { x: left + width / 2, y: top + height / 2 }, roles);
};

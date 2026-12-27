import {
  inlineRolesOf,
  type PaintedProperty,
  type PaintedRole,
  paintedRolesOf,
  textStyleOf,
} from './theme-keys.ts';
import { roleVariable } from './theme-roles.ts';

/** What a scene shows in one place, among what the theme paints: a ground, a line around it, a text or an icon. */
export interface Mark {
  element: Element;
  /** The role it is painted with, or null while it goes from one to another. */
  role: string | null;
  /** The style of a text, and where its lines are in the window. */
  text?: { style: string; box: Box };
}

export interface Point {
  x: number;
  y: number;
}
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  /** The radius of its corners, or null when it has none of its own. */
  radius: string | null;
}

/** A mark as it is found, before its colour is read. */
interface Found {
  element: Element;
  property: PaintedProperty;
  /** Where the lines of a text are. */
  textBox?: Box;
}

/** Below this size, a ground is a dot on another one. */
const GROUND_SIZE_MIN = 8;
/** How far inside an outlined box its line is pointed at: the line itself is too thin. */
const LINE_REACH = 4;
/** An outlined box up to this size is all line: nobody points inside a checkbox. */
const LINED_SIZE_MAX = 24;

const candidatesOf = (element: Element, roles: readonly string[]) => [
  ...paintedRolesOf(element.classList, roles),
  ...(element instanceof HTMLElement
    ? inlineRolesOf(element.style, roles)
    : []),
];

const isShown = (element: Element) =>
  element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

const isInRect = (
  { left, top, width, height }: Omit<Box, 'radius'>,
  { x, y }: Point,
) => x >= left && x <= left + width && y >= top && y <= top + height;

/** A corner radius in pixels, which never goes past the middle of the box. */
const cornerOf = (radius: string, width: number, height: number) => {
  const value = Number.parseFloat(radius) || 0;
  const most = Math.min(width, height) / 2;
  return Math.min(radius.includes('%') ? (value / 100) * width : value, most);
};

/** Whether an element's box has the point, its round corners left out, at `inset` pixels or more from its edge. */
const isInBox = (element: Element, { x, y }: Point, inset = 0) => {
  const rect = element.getBoundingClientRect();
  const fromLeft = x - rect.left;
  const fromTop = y - rect.top;
  // The distances to the nearest corner, along each side.
  const across = Math.min(fromLeft, rect.width - fromLeft) - inset;
  const down = Math.min(fromTop, rect.height - fromTop) - inset;
  if (across < 0 || down < 0) return false;
  const side = fromLeft < rect.width / 2 ? 'left' : 'right';
  const end = fromTop < rect.height / 2 ? 'top' : 'bottom';
  const radius = Math.max(
    0,
    cornerOf(
      getComputedStyle(element).getPropertyValue(
        `border-${end}-${side}-radius`,
      ),
      rect.width,
      rect.height,
    ) - inset,
  );
  return (
    across >= radius ||
    down >= radius ||
    Math.hypot(radius - across, radius - down) <= radius
  );
};

/** Where an element is in the window, with its corners. */
export const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const { borderRadius } = getComputedStyle(element);
  const radius = Number.parseFloat(borderRadius) ? borderRadius : null;
  return { left, top, width, height, radius };
};

/** The box around all the others. */
const unionOf = (rects: readonly DOMRect[]): Box => {
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  return {
    left,
    top,
    width: Math.max(...rects.map((rect) => rect.right)) - left,
    height: Math.max(...rects.map((rect) => rect.bottom)) - top,
    radius: null,
  };
};

/** The ground an element paints at a point inside its box. */
const groundOf = (
  element: Element,
  candidates: readonly PaintedRole[],
): Found | null => {
  const { width, height } = element.getBoundingClientRect();
  if (Math.max(width, height) < GROUND_SIZE_MIN) return null;
  return candidates.some(({ property }) => property === 'background-color')
    ? { element, property: 'background-color' }
    : null;
};

/** The line around an element, when a point inside its box is near it. */
const lineOf = (
  element: Element,
  point: Point,
  candidates: readonly PaintedRole[],
): Found | null => {
  const isLined =
    candidates.some(({ property }) => property === 'border-top-color') &&
    Number.parseFloat(getComputedStyle(element).borderTopWidth) > 0;
  if (!isLined) return null;
  const { width, height } = element.getBoundingClientRect();
  const isSmall = Math.max(width, height) <= LINED_SIZE_MAX;
  return isSmall || !isInBox(element, point, LINE_REACH)
    ? { element, property: 'border-top-color' }
    : null;
};

/** The text an element writes itself, when one of its lines has the point. The whole line counts: between two letters is still the text. */
const textOf = (element: Element, point: Point): Found | null => {
  if (element instanceof HTMLInputElement)
    return element.type === 'text' && element.value && isInBox(element, point)
      ? { element, property: 'color', textBox: boxOf(element) }
      : null;
  for (const node of element.childNodes) {
    if (!(node instanceof Text) || !node.data.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()];
    if (lines.some((line) => isInRect(line, point)))
      return { element, property: 'color', textBox: unionOf(lines) };
  }
  return null;
};

/** What an SVG draws at the point. An icon takes the colour of the text and counts as a whole; a drawing with a role of its own counts by its shape. */
const drawingOf = (
  element: SVGSVGElement,
  point: Point,
  candidates: readonly PaintedRole[],
): Found | null => {
  const paths = [...element.querySelectorAll('path')];
  if (candidates.some(({ property }) => property === 'fill')) {
    const isDrawn = paths.some((path) => {
      const matrix = path.getScreenCTM();
      return (
        !!matrix &&
        path.isPointInFill(
          new DOMPoint(point.x, point.y).matrixTransform(matrix.inverse()),
        )
      );
    });
    return isDrawn ? { element, property: 'fill' } : null;
  }
  const box = unionOf(paths.map((path) => path.getBoundingClientRect()));
  return paths.length > 0 && isInRect(box, point)
    ? { element, property: 'color' }
    : null;
};

/** What is painted at the point, from the one behind to the one in front. The elements of a preview are stacked in the order they are written. */
function* marksAt(
  element: Element,
  point: Point,
  roles: readonly string[],
): Generator<Found | null> {
  if (!isShown(element)) return;
  const candidates = candidatesOf(element, roles);
  if (element instanceof SVGSVGElement) {
    yield drawingOf(element, point, candidates);
    return;
  }
  const isInside = isInBox(element, point);
  if (!isInside && getComputedStyle(element).overflowX !== 'visible') return;
  if (isInside) {
    yield groundOf(element, candidates);
    yield lineOf(element, point, candidates);
  }
  yield textOf(element, point);
  for (const child of element.children) yield* marksAt(child, point, roles);
}

/** Gives `read` the colour of each role in a scene (one in dark mode has its own), and returns what it finds. */
const withColors = <Result>(
  scene: Element,
  read: (colorOf: (role: string) => string) => Result,
): Result => {
  const probe = document.createElement('span');
  // In the scene, but in none of its parts: who follows the changes of a part does not see the probe.
  scene.append(probe);
  try {
    return read((role) => {
      probe.style.color = `var(${roleVariable(role)})`;
      return getComputedStyle(probe).color;
    });
  } finally {
    probe.remove();
  }
};

/** An element and the ones around it, up to the scene: a text takes its colour and its style from the nearest that sets them. */
function* upTo(scene: Element, element: Element): Generator<Element> {
  for (
    let current: Element | null = element;
    current;
    current = current === scene ? null : current.parentElement
  )
    yield current;
}

/** The role that paints a property of an element now, among those the classes in reach may give it. */
const roleOf = (
  scene: Element,
  { element, property }: Pick<Found, 'element' | 'property'>,
  roles: readonly string[],
): string | null => {
  const painted = getComputedStyle(element).getPropertyValue(property);
  const givers = property === 'color' ? upTo(scene, element) : [element];
  return withColors(scene, (colorOf) => {
    for (const giver of givers) {
      const applied = candidatesOf(giver, roles).find(
        (candidate) =>
          candidate.property === property &&
          colorOf(candidate.role) === painted,
      );
      if (applied) return applied.role;
    }
    return null;
  });
};

const textStyleAround = (scene: Element, element: Element) => {
  for (const current of upTo(scene, element)) {
    const style = textStyleOf(current.classList);
    if (style) return style;
  }
  return undefined;
};

/** What a visitor sees at a point of a scene. */
export const markAt = (
  scene: Element,
  point: Point,
  roles: readonly string[],
): Mark | null => {
  const front = [...marksAt(scene, point, roles)].findLast(Boolean);
  if (!front) return null;
  const { element, textBox } = front;
  const style = textBox && textStyleAround(scene, element);
  return {
    element,
    role: roleOf(scene, front, roles),
    text: style ? { style, box: textBox } : undefined,
  };
};

/** The ground of a part, or what is behind a part that has none. */
export const groundOfPart = (
  scene: Element,
  part: Element,
  roles: readonly string[],
): Mark | null => {
  for (const element of [part, ...part.querySelectorAll('*')]) {
    if (!isShown(element)) continue;
    const ground = groundOf(element, candidatesOf(element, roles));
    const role = ground && roleOf(scene, ground, roles);
    if (role) return { element, role };
  }
  const { left, top } = part.getBoundingClientRect();
  // At its corner, where it has neither text nor icon.
  return markAt(scene, { x: left + 1, y: top + 1 }, roles);
};

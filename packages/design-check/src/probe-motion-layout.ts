// The motion that moves the layout (probe-page.ts, layoutShifts): an animation of a property that takes part in the layout
// pushes the elements around it. Pure functions over the report, so they are tested without a browser.
import { createFinding, type Finding } from './finding';
import { place } from './probe-motion';
import { followsInDocument, isRelated } from './probe-paths';
import type { AnimationEntry, MotionReport } from './probe-page';

// A box that moves by this many px or less has not moved: sub-pixel rounding, and the snapping of glyphs when a size
// changes, move a box by about a pixel, so 2 px is past that noise.
export const LAYOUT_SHIFT_MIN_PX = 2;

// The properties of the layout, named as the keyframes name them (camelCase, as the Web Animations API gives them): the
// sizes (the minimum and the maximum ones too), the margins, the paddings, the offsets (the logical insets too), the border widths,
// the font size, the line height, the gaps, the flex basis and the grid tracks.
const LAYOUT_PROPERTY =
  /^(width|height|(min|max)(Width|Height)|(margin|padding)(Top|Right|Bottom|Left|Block|Inline)?|top|right|bottom|left|inset(Block|Inline)?(Start|End)?|border(Top|Right|Bottom|Left)Width|fontSize|lineHeight|gap|rowGap|columnGap|gridRowGap|gridColumnGap|flexBasis|grid(Template|Auto)(Columns|Rows))$/;

const isLayoutProperty = (name: string): boolean =>
  LAYOUT_PROPERTY.test(
    name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()),
  );

/**
 * The keyframe of an animation that changes a property of the layout, as the report names it ("height 0px -> 120px"), or
 * null when none does: a transform, an opacity, or a layout property whose first and last values are the same. A keyframe
 * with a single value is changed by the element's own value at its other end.
 */
export function layoutChangeOf(
  animation: Pick<AnimationEntry, 'keyframes'>,
): string | null {
  return (
    animation.keyframes.find((keyframe) => {
      const name = keyframe.split(' ')[0];
      if (!isLayoutProperty(name)) return false;
      const arrow = keyframe.indexOf(' -> ');
      if (arrow < 0) return true;
      return (
        keyframe.slice(name.length + 1, arrow) !==
        keyframe.slice(arrow + ' -> '.length)
      );
    }) ?? null
  );
}

// How far a box moved between its place before and its place after: the larger of the two axes.
const movedBy = (
  before: readonly [number, number],
  after: readonly [number, number],
): number =>
  Math.max(Math.abs(after[0] - before[0]), Math.abs(after[1] - before[1]));

/**
 * The elements that the layout-changing animations push: for each animated element, one finding when an element of its
 * section that follows it in the document, and that is neither animated, nor inside an animated element, nor an ancestor of
 * one, is further than LAYOUT_SHIFT_MIN_PX from where it was before the first shift the browser reported for it while the
 * animation was in its active phase and in the flow of the layout (and where it is when the report is read). Transforms
 * never count. One finding per animated element.
 */
export function layoutShiftFindings(
  report: Pick<MotionReport, 'animations' | 'layoutShifts' | 'shiftedAt'>,
): Finding[] {
  const animatedPaths = report.animations
    .map((animation) => animation.path)
    .filter((path) => path !== '');
  const movers = new Map<
    string,
    { animation: AnimationEntry; change: string }
  >();
  for (const animation of report.animations) {
    const change = layoutChangeOf(animation);
    if (animation.path === '' || change === null || movers.has(animation.path))
      continue;
    movers.set(animation.path, { animation, change });
  }
  const findings: Finding[] = [];
  for (const [path, { animation, change }] of movers) {
    if (animation.section === null) continue;
    const before = new Map<string, [number, number]>();
    for (const shift of report.layoutShifts) {
      // Only a shift while the animation moved its element in the flow of the layout counts (see activeAt in probe-page.ts).
      if (!shift.active.some((active) => active.path === path && active.inFlow))
        continue;
      for (const source of shift.sources) {
        if (source.section !== animation.section) continue;
        // In the flow, an element moves the ones after it in the document, never the ones before it.
        if (!followsInDocument(source.path, path)) continue;
        if (animatedPaths.some((animated) => isRelated(source.path, animated)))
          continue;
        if (!before.has(source.path)) before.set(source.path, source.before);
      }
    }
    const pushed: number[] = [];
    for (const [elementPath, start] of before) {
      const now = report.shiftedAt[elementPath];
      if (now === undefined) continue;
      const moved = movedBy(start, now);
      if (moved > LAYOUT_SHIFT_MIN_PX) pushed.push(moved);
    }
    if (pushed.length === 0) continue;
    const count = pushed.length;
    findings.push(
      createFinding(
        'WARN',
        'motion-layout-shift',
        place(animation.selector, animation.section),
        change +
          ' pushes ' +
          count +
          (count === 1 ? ' element' : ' elements') +
          ' by up to ' +
          Math.round(Math.max(...pushed)) +
          'px: animate a transform, or reserve the space',
      ),
    );
  }
  return findings;
}

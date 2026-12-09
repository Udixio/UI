// The motion that moves the layout (probe-motion-layout.ts), judged from the shifts the sampler records: no browser.
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  LAYOUT_SHIFT_MIN_PX,
  layoutChangeOf,
  layoutShiftFindings,
} from './probe-motion-layout';
import type { AnimationEntry, LayoutShift, MotionReport } from './probe-page';

const SECTION_ONE = 'html > body:nth-child(2) > section:nth-child(1)';
const BANNER = SECTION_ONE + ' > div:nth-child(1)';
const TEXT = SECTION_ONE + ' > p:nth-child(2)';
const OTHER_TEXT = SECTION_ONE + ' > p:nth-child(3)';
const SECOND_SECTION_TEXT =
  'html > body:nth-child(2) > section:nth-child(2) > p:nth-child(1)';

// A finite animation of the banner that changes its height from 0 to 120 px, as the sampler reports it.
const grows = (overrides: Partial<AnimationEntry> = {}): AnimationEntry => ({
  type: 'CSSAnimation',
  name: 'grow',
  selector: 'div.banner',
  section: 1,
  duration: 600,
  delay: 0,
  iterations: 1,
  direction: 'normal',
  fill: 'both',
  easing: 'ease-out',
  properties: ['height'],
  keyframes: ['height 0px -> 120px'],
  firstSeen: 300,
  state: 'finished',
  live: true,
  boxed: true,
  remaining: 0,
  timeline: 'document',
  changes: true,
  seenRunning: true,
  path: BANNER,
  inView: [],
  offscreen: [],
  scrub: null,
  ...overrides,
});

// One shift the browser reported while the banner's animation was in its active phase: the element at a path was at `before`
// (page pixels), and the banner's element was in the flow of the layout, or not.
const shifted = (
  at: number,
  path: string,
  before: [number, number],
  section: number | null = 1,
  inFlow = true,
): LayoutShift => ({
  at,
  active: [{ path: BANNER, inFlow }],
  sources: [{ path, section, before }],
});

type Report = Pick<MotionReport, 'animations' | 'layoutShifts' | 'shiftedAt'>;

// The report, with where each moved element is when it is read.
const report = (
  animations: AnimationEntry[],
  layoutShifts: LayoutShift[],
  shiftedAt: Record<string, [number, number]>,
): Report => ({ animations, layoutShifts, shiftedAt });

describe('layoutChangeOf: the keyframe of a property that takes part in the layout', () => {
  it('names the keyframe of a size, a margin or a font size that changes', () => {
    assert.equal(layoutChangeOf(grows()), 'height 0px -> 120px');
    assert.equal(
      layoutChangeOf({ keyframes: ['marginTop 0px -> 8px'] }),
      'marginTop 0px -> 8px',
    );
    assert.equal(
      layoutChangeOf({ keyframes: ['font-size 12px -> 20px'] }),
      'font-size 12px -> 20px',
    );
  });

  it('names the keyframe of a minimum or maximum size, a border width or a logical inset that changes', () => {
    assert.equal(
      layoutChangeOf({ keyframes: ['max-height 0px -> 120px'] }),
      'max-height 0px -> 120px',
    );
    assert.equal(
      layoutChangeOf({ keyframes: ['min-width 40px -> 80px'] }),
      'min-width 40px -> 80px',
    );
    assert.equal(
      layoutChangeOf({ keyframes: ['borderTopWidth 0px -> 2px'] }),
      'borderTopWidth 0px -> 2px',
    );
    assert.equal(
      layoutChangeOf({ keyframes: ['insetInlineStart 0px -> 12px'] }),
      'insetInlineStart 0px -> 12px',
    );
  });

  it('gives nothing for a transform, an opacity, or a layout property that starts and ends at one value', () => {
    assert.equal(
      layoutChangeOf({
        keyframes: ['transform translateY(0px) -> translateY(120px)'],
      }),
      null,
    );
    assert.equal(layoutChangeOf({ keyframes: ['opacity 0 -> 1'] }), null);
    assert.equal(layoutChangeOf({ keyframes: ['width 100px -> 100px'] }), null);
  });
});

describe('layoutShiftFindings: the layout-changing animations that push an unrelated element', () => {
  it('warns about an animation that pushes the text under it, by how far the text is from where it was before the run', () => {
    // The shifts stop before the end of the move (its last steps are too small to be reported): the text is read where it is.
    const findings = layoutShiftFindings(
      report(
        [grows()],
        [shifted(1100, TEXT, [24, 300]), shifted(1150, TEXT, [24, 330])],
        { [TEXT]: [24, 420] },
      ),
    );
    assert.deepEqual(
      findings.map((finding) => [finding.level, finding.kind, finding.message]),
      [
        [
          'WARN',
          'motion-layout-shift',
          'div.banner (section 1): height 0px -> 120px pushes 1 element by up to 120px: animate a transform, or reserve the space',
        ],
      ],
    );
  });

  it('gives nothing for a move of LAYOUT_SHIFT_MIN_PX or less', () => {
    assert.equal(LAYOUT_SHIFT_MIN_PX, 2);
    assert.deepEqual(
      layoutShiftFindings(
        report([grows()], [shifted(1100, TEXT, [24, 300])], {
          [TEXT]: [24, 302],
        }),
      ),
      [],
    );
  });

  it('gives nothing for an element that is back where it was before the run', () => {
    assert.deepEqual(
      layoutShiftFindings(
        report([grows()], [shifted(1100, TEXT, [24, 300])], {
          [TEXT]: [24, 300],
        }),
      ),
      [],
    );
  });

  it('never counts an element inside the animated one, an ancestor of it, or an element that is animated itself', () => {
    const textFades = grows({
      path: TEXT,
      selector: 'p',
      name: 'reveal',
      properties: ['transform'],
      keyframes: ['transform translateY(8px) -> translateY(0px)'],
    });
    const inside = BANNER + ' > span:nth-child(1)';
    assert.deepEqual(
      layoutShiftFindings(
        report(
          [grows(), textFades],
          [
            shifted(1100, inside, [24, 300]),
            shifted(1100, SECTION_ONE, [0, 300]),
            shifted(1100, TEXT, [24, 300]),
          ],
          { [inside]: [24, 420], [SECTION_ONE]: [0, 420], [TEXT]: [24, 420] },
        ),
      ),
      [],
    );
  });

  it("counts only the elements of the animation's own section", () => {
    assert.deepEqual(
      layoutShiftFindings(
        report([grows()], [shifted(1100, SECOND_SECTION_TEXT, [24, 300], 2)], {
          [SECOND_SECTION_TEXT]: [24, 420],
        }),
      ),
      [],
    );
  });

  it('counts only the shifts that happen while the animation is in its active phase', () => {
    assert.deepEqual(
      layoutShiftFindings(
        report(
          [grows()],
          [
            {
              at: 1100,
              active: [],
              sources: [{ path: TEXT, section: 1, before: [24, 300] }],
            },
          ],
          { [TEXT]: [24, 420] },
        ),
      ),
      [],
    );
  });

  it('gives nothing for an animation out of the flow of the layout, which moves no other element by its size', () => {
    assert.deepEqual(
      layoutShiftFindings(
        report([grows()], [shifted(1100, TEXT, [24, 300], 1, false)], {
          [TEXT]: [24, 420],
        }),
      ),
      [],
    );
  });

  it('gives nothing for an element that comes before the animated one in the document: only what follows moves with its size', () => {
    const textGrows = grows({ path: TEXT, selector: 'p', name: 'reveal' });
    assert.deepEqual(
      layoutShiftFindings(
        report(
          [textGrows],
          [
            {
              at: 1100,
              active: [{ path: TEXT, inFlow: true }],
              sources: [{ path: BANNER, section: 1, before: [24, 300] }],
            },
          ],
          { [BANNER]: [24, 420] },
        ),
      ),
      [],
    );
  });

  it('gives nothing for an animation of a property that takes no part in the layout', () => {
    const slides = grows({
      properties: ['transform'],
      keyframes: ['transform translateY(0px) -> translateY(120px)'],
    });
    assert.deepEqual(
      layoutShiftFindings(
        report([slides], [shifted(1100, TEXT, [24, 300])], {
          [TEXT]: [24, 420],
        }),
      ),
      [],
    );
  });

  it('gives one finding per animated element, with how many elements it pushes', () => {
    const findings = layoutShiftFindings(
      report(
        [grows()],
        [shifted(1100, TEXT, [24, 300]), shifted(1100, OTHER_TEXT, [24, 340])],
        { [TEXT]: [24, 420], [OTHER_TEXT]: [24, 460] },
      ),
    );
    assert.deepEqual(
      findings.map((finding) => finding.message),
      [
        'div.banner (section 1): height 0px -> 120px pushes 2 elements by up to 120px: animate a transform, or reserve the space',
      ],
    );
  });

  it('gives nothing for an element that is no longer on the page when the report is read', () => {
    assert.deepEqual(
      layoutShiftFindings(
        report([grows()], [shifted(1100, TEXT, [24, 300])], {}),
      ),
      [],
    );
  });
});

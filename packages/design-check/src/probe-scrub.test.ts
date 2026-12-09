// The judgement of the scroll-driven animations over reports built by hand: no browser.
import { describe, expect, it } from 'vitest';
import { formatFinding } from './finding';
import type { AnimationEntry, MotionReport, ScrubReading } from './probe-page';
import {
  judgedScrub,
  scrubAdvanced,
  scrubStillFindings,
  SCRUB_PROGRESS_EPSILON,
} from './probe-scrub';

const SOURCE_PATH = 'html > body > div:nth-child(2)';

// What a scroll-driven animation follows: by default a stage that clips and does not scroll, whose progress holds still.
const scrub = (overrides: Partial<ScrubReading> = {}): ScrubReading => ({
  progressRange: [0.649, 0.649],
  inactiveSample: false,
  source: 'div.stage',
  sourcePath: SOURCE_PATH,
  documentScroller: false,
  visitorScrolls: false,
  ...overrides,
});

// A scroll-driven animation of a piece of a bar, as the sampler reports it.
const animation = (
  overrides: Partial<AnimationEntry> = {},
): AnimationEntry => ({
  type: 'CSSAnimation',
  name: 'grow',
  selector: 'div.product-piece',
  section: 1,
  duration: 'auto',
  delay: 0,
  iterations: 1,
  direction: 'normal',
  fill: 'both',
  easing: 'linear',
  properties: ['transform'],
  keyframes: ['transform scaleX(0) -> scaleX(1)'],
  firstSeen: 300,
  state: 'running',
  live: true,
  remaining: null,
  timeline: 'view',
  changes: true,
  seenRunning: true,
  path: SOURCE_PATH + ' > div:nth-child(1)',
  inView: [],
  offscreen: [],
  scrub: scrub(),
  ...overrides,
});

const report = (
  animations: AnimationEntry[],
): Pick<MotionReport, 'animations'> => ({
  animations,
});

const STILL =
  "An ancestor that clips with overflow hidden or auto becomes the timeline's scroller; overflow: clip does not";

describe('scrubAdvanced: whether the progress of a scroll-driven animation moved', () => {
  it('advanced when two of its progress values are more than the epsilon apart', () => {
    expect(scrubAdvanced(scrub({ progressRange: [0.2, 0.4] }))).toBe(true);
    expect(SCRUB_PROGRESS_EPSILON).toBe(0.01);
  });

  it('did not advance when its values differ by no more than the epsilon, or not at all', () => {
    expect(scrubAdvanced(scrub({ progressRange: [0.5, 0.505] }))).toBe(false);
    expect(scrubAdvanced(scrub({ progressRange: [0.649, 0.649] }))).toBe(false);
  });

  it('advanced when a sample read a null progress while another read a number: the scroll brought it in and out of its range', () => {
    expect(
      scrubAdvanced(scrub({ progressRange: [0.3, 0.3], inactiveSample: true })),
    ).toBe(true);
  });

  it('did not advance when no sample read a number: a null progress against a null one is no change', () => {
    expect(
      scrubAdvanced(scrub({ progressRange: null, inactiveSample: true })),
    ).toBe(false);
  });
});

describe('judgedScrub: what the probe scrolls and judges', () => {
  it('judges the document scroller, and a source the visitor cannot scroll, but not a source the visitor scrolls on its own', () => {
    expect(
      judgedScrub(scrub({ documentScroller: true, visitorScrolls: true })),
    ).toBe(true);
    expect(
      judgedScrub(scrub({ documentScroller: true, visitorScrolls: false })),
    ).toBe(true);
    expect(
      judgedScrub(scrub({ documentScroller: false, visitorScrolls: false })),
    ).toBe(true);
    expect(
      judgedScrub(scrub({ documentScroller: false, visitorScrolls: true })),
    ).toBe(false);
  });
});

describe('scrubStillFindings: the scroll-driven animations that follow a source which cannot scroll', () => {
  it('raises one FAIL for the animations of a section that follow one stage, naming how many and the first', () => {
    const stuck = Array.from({ length: 6 }, (_, index) =>
      animation({
        path: SOURCE_PATH + ' > div:nth-child(' + (index + 1) + ')',
      }),
    );
    const findings = scrubStillFindings(report(stuck)).map(formatFinding);
    expect(findings).toEqual([
      'FAIL scrub-still section 1: 6 scroll-driven animations (the first: grow auto on div.product-piece) follow div.stage, which does not scroll: they never advance. ' +
        STILL,
    ]);
  });

  it('leaves out the animations that advanced, that scroll on their own, and that change nothing', () => {
    const findings = scrubStillFindings(
      report([
        animation({ scrub: scrub({ progressRange: [0.1, 0.9] }) }),
        animation({
          scrub: scrub({ visitorScrolls: true, documentScroller: false }),
        }),
        animation({ changes: false }),
        animation({ scrub: null, timeline: 'document' }),
      ]),
    );
    expect(findings).toEqual([]);
  });

  it('raises one finding for each source of a section, and one for the animations that belong to no section', () => {
    const other = scrub({
      source: 'div.band',
      sourcePath: SOURCE_PATH + ' > div:nth-child(3)',
    });
    const findings = scrubStillFindings(
      report([
        animation(),
        animation({ scrub: other, section: 1 }),
        animation({ section: null }),
      ]),
    ).map(formatFinding);
    expect(findings).toHaveLength(3);
    expect(findings[0]).toMatch(
      /^FAIL scrub-still section 1: 1 scroll-driven animation \(grow auto on div\.product-piece\) follows div\.stage, which does not scroll: it never advances\. /,
    );
    expect(findings[1]).toMatch(
      /^FAIL scrub-still section 1: 1 scroll-driven animation \(.*\) follows div\.band, which does not scroll: it never advances\. /,
    );
    expect(findings[2]).toMatch(
      /^FAIL scrub-still page: 1 scroll-driven animation \(.*\) follows div\.stage, which does not scroll: it never advances\. /,
    );
  });

  it('names no clipping ancestor for the document scroller, whose page does not scroll', () => {
    const [finding] = scrubStillFindings(
      report([
        animation({
          scrub: scrub({
            source: 'html',
            sourcePath: 'html',
            documentScroller: true,
          }),
        }),
        animation({
          scrub: scrub({
            source: 'html',
            sourcePath: 'html',
            documentScroller: true,
          }),
        }),
      ]),
    ).map(formatFinding);
    expect(finding).toBe(
      'FAIL scrub-still section 1: 2 scroll-driven animations (the first: grow auto on div.product-piece) follow html, which does not scroll: they never advance',
    );
  });
});

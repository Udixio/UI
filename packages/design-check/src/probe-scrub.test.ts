// The judgement of the scroll-driven animations over reports built by hand: no browser.
import { describe, expect, it } from 'vitest';
import { formatFinding } from './finding';
import type { AnimationEntry, MotionReport, ScrubReading } from './probe-page';
import {
  judgedScrub,
  onPageScrub,
  scrubAdvanced,
  scrubStillFindings,
  SCRUB_PROGRESS_EPSILON,
} from './probe-scrub';

const SOURCE_PATH = 'html > body > div:nth-child(2)';

// What a scroll-driven animation follows: by default a stage that clips and does not scroll, whose progress holds still.
const scrub = (overrides: Partial<ScrubReading> = {}): ScrubReading => ({
  progressRange: [0.649, 0.649],
  toggledWhileScrolled: false,
  source: 'div.stage',
  sourcePath: SOURCE_PATH,
  documentScroller: false,
  sourceClips: true,
  visitorScrolls: false,
  ...overrides,
});

// A scroll-driven animation of a piece of a bar, as the sampler reports it: on the page, with a box.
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
  boxed: true,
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
): Pick<MotionReport, 'animations'> => ({ animations });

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

  it('advanced when its progress went between null and a number while the window scrolled', () => {
    expect(
      scrubAdvanced(
        scrub({ progressRange: [0.3, 0.3], toggledWhileScrolled: true }),
      ),
    ).toBe(true);
  });

  it('did not advance when a null progress was followed by a constant number with no scroll in between', () => {
    expect(
      scrubAdvanced(
        scrub({ progressRange: [0.3, 0.3], toggledWhileScrolled: false }),
      ),
    ).toBe(false);
  });

  it('did not advance when no sample read a number', () => {
    expect(
      scrubAdvanced(
        scrub({ progressRange: null, toggledWhileScrolled: false }),
      ),
    ).toBe(false);
  });
});

describe('judgedScrub: what the probe scrolls and judges', () => {
  it('judges the document scroller when the page is larger than the window: the window scroll moves it', () => {
    expect(
      judgedScrub(
        scrub({
          documentScroller: true,
          sourceClips: false,
          visitorScrolls: true,
        }),
      ),
    ).toBe(true);
  });

  it('does not judge the document scroller of a page that does not scroll', () => {
    expect(
      judgedScrub(
        scrub({
          documentScroller: true,
          sourceClips: false,
          visitorScrolls: false,
        }),
      ),
    ).toBe(false);
  });

  it('judges a box that clips, whatever its content: nobody scrolls it', () => {
    expect(
      judgedScrub(scrub({ sourceClips: true, visitorScrolls: false })),
    ).toBe(true);
  });

  it('does not judge a box the visitor scrolls on its own, whether its content overflows or not', () => {
    expect(
      judgedScrub(scrub({ sourceClips: false, visitorScrolls: true })),
    ).toBe(false);
  });

  it('does not judge a source that neither clips nor scrolls', () => {
    expect(
      judgedScrub(scrub({ sourceClips: false, visitorScrolls: false })),
    ).toBe(false);
  });
});

describe('onPageScrub: the scroll-driven animations the probe reads', () => {
  it('reads one that changes something, is still on the page with a box, and follows a source', () => {
    expect(onPageScrub(animation())).toBe(true);
  });

  it('does not read one that was cancelled or removed, one on a box that is display: none, one with no source, or one that changes nothing', () => {
    expect(onPageScrub(animation({ live: false }))).toBe(false);
    expect(onPageScrub(animation({ boxed: false }))).toBe(false);
    expect(onPageScrub(animation({ scrub: scrub({ sourcePath: '' }) }))).toBe(
      false,
    );
    expect(onPageScrub(animation({ changes: false }))).toBe(false);
  });
});

describe('scrubStillFindings: a scroll-driven animation that follows a box which clips and never advances', () => {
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

  it('leaves out the animations that advanced, that the visitor scrolls, that change nothing, and that are not on the page', () => {
    const findings = scrubStillFindings(
      report([
        animation({ scrub: scrub({ progressRange: [0.1, 0.9] }) }),
        animation({ scrub: scrub({ toggledWhileScrolled: true }) }),
        animation({
          scrub: scrub({ sourceClips: false, visitorScrolls: true }),
        }),
        animation({ changes: false }),
        animation({ scrub: null, timeline: 'document' }),
        animation({ live: false }),
        animation({ boxed: false }),
      ]),
    );
    expect(findings).toEqual([]);
  });

  it('raises no FAIL for a box whose overflow is auto, though its content fits: a carousel whose items fit is right', () => {
    const findings = scrubStillFindings(
      report([
        animation({
          scrub: scrub({ sourceClips: false, visitorScrolls: true }),
        }),
      ]),
    );
    expect(findings).toEqual([]);
  });

  it('raises no FAIL for the document scroller of a page that does not scroll: the window scroll never moves it, and it is not judged', () => {
    const findings = scrubStillFindings(
      report([
        animation({
          scrub: scrub({
            source: 'html',
            sourcePath: 'html',
            documentScroller: true,
            sourceClips: false,
            visitorScrolls: false,
          }),
        }),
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
});

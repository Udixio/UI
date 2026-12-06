// The loops of --motion judged over reports built by hand: no browser.
import { it } from 'vitest';
import assert from 'node:assert/strict';
import { loopGroups, loopOffscreenFindings } from './probe-motion-loops';
import type { AnimationEntry, MotionReport } from './probe-page';

const SECTION_ONE = 'html > body:nth-child(2) > section:nth-child(1)';
const RIBBONS = SECTION_ONE + ' > div:nth-child(1)';
// Each in its own row: not siblings of one another, as the three loops of a screen are.
const LOGOS = SECTION_ONE + ' > div:nth-child(2) > ul:nth-child(1)';
const PULSE = SECTION_ONE + ' > div:nth-child(3) > span:nth-child(1)';

// A loop of an element of section 1: an infinite animation that changes something, on the document's clock.
const loop = (overrides: Partial<AnimationEntry> = {}): AnimationEntry => ({
  type: 'CSSAnimation',
  name: 'drift',
  selector: 'div.ribbons',
  section: 1,
  duration: 26000,
  delay: 0,
  iterations: 'infinite',
  direction: 'normal',
  fill: 'none',
  easing: 'linear',
  properties: ['transform'],
  keyframes: ['transform translateX(0px) -> translateX(300px)'],
  firstSeen: 100,
  state: 'running',
  live: true,
  remaining: null,
  timeline: 'document',
  changes: true,
  seenRunning: true,
  path: RIBBONS,
  inView: [],
  offscreen: [],
  ...overrides,
});
const report = (
  animations: AnimationEntry[],
  scrolledAt: number | null = 1000,
): Pick<MotionReport, 'animations' | 'scrolledAt'> => ({
  animations,
  scrolledAt,
});

it('a loop that keeps running out of view after the page scrolled is a warning, with how long it ran out of view', () => {
  const findings = loopOffscreenFindings(
    report([loop({ offscreen: [[1200, 3600]] })]),
  );
  assert.deepEqual(
    findings.map((finding) => [finding.level, finding.kind, finding.message]),
    [
      [
        'WARN',
        'loop-offscreen',
        'div.ribbons (section 1): drift 26000ms runs out of view (2400 ms seen): pause it out of view',
      ],
    ],
  );
});

it('only the time out of view after the page scrolled counts', () => {
  // Out of view before the scroll: nothing. Out of view across it: the part after it, 1000 ms.
  assert.deepEqual(
    loopOffscreenFindings(report([loop({ offscreen: [[100, 900]] })], 1000)),
    [],
  );
  const across = loopOffscreenFindings(
    report([loop({ offscreen: [[500, 5000]] })], 4000),
  );
  assert.equal(across.length, 1);
  assert.match(across[0].message, /\(1000 ms seen\)/);
});

it('a stretch out of view no longer than the grace time is not a loop that keeps running', () => {
  assert.deepEqual(
    loopOffscreenFindings(report([loop({ offscreen: [[1200, 1400]] })])),
    [],
  );
});

it('a page that never scrolled gives nothing', () => {
  assert.deepEqual(
    loopOffscreenFindings(report([loop({ offscreen: [[1200, 9000]] })], null)),
    [],
  );
});

it('only a loop counts: a finite animation, a scroll-driven one and one that changes nothing do not', () => {
  const offscreen: [number, number][] = [[1200, 9000]];
  const finite = loop({ iterations: 1, offscreen });
  const scrubbed = loop({ timeline: 'view', offscreen });
  const still = loop({ changes: false, offscreen });
  assert.deepEqual(
    loopOffscreenFindings(report([finite, scrubbed, still])),
    [],
  );
});

it('one finding per group of sibling or nested loops, for the one out of view the longest', () => {
  const first = loop({
    selector: 'div.a',
    path: SECTION_ONE + ' > div:nth-child(1)',
    offscreen: [[1200, 3600]],
  });
  const second = loop({
    selector: 'div.b',
    path: SECTION_ONE + ' > div:nth-child(2)',
    offscreen: [[1200, 4200]],
  });
  const findings = loopOffscreenFindings(report([first, second]));
  assert.equal(findings.length, 1);
  assert.match(
    findings[0].message,
    /^div\.b \(section 1\): .*\(3000 ms seen\)/,
  );
});

it('loops are grouped when they are siblings or one inside the other, and apart otherwise', () => {
  const ribbons = loop({ path: RIBBONS });
  const logos = loop({ selector: 'ul.logos', path: LOGOS });
  const pulse = loop({ selector: 'span.pulse', path: PULSE });
  const inside = loop({ selector: 'li', path: LOGOS + ' > li:nth-child(1)' });
  const groups = loopGroups([ribbons, logos, pulse, inside]).map((group) =>
    group.map((animation) => animation.selector),
  );
  assert.deepEqual(groups, [
    ['div.ribbons'],
    ['ul.logos', 'li'],
    ['span.pulse'],
  ]);
  // Three siblings are one group.
  const siblings = [
    RIBBONS,
    SECTION_ONE + ' > div:nth-child(2)',
    SECTION_ONE + ' > div:nth-child(3)',
  ].map((path) => loop({ path }));
  assert.equal(loopGroups(siblings).length, 1);
});

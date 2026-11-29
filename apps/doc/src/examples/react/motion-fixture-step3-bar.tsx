// The islands of the step 3/8 demo page (spec §9.6), on /motion/fixtures/step3-slice. The bar is sticky, on one surface: a first row
// with the Reduced motion switch and the Speed slider, and from md up a second row with the section navigation, at full width. Speed
// sets the time factor of the page's main element. The views choose the HTML or the React column of section 1/4 on a narrow screen.
// Not documentation examples.
import { useEffect, useRef, useState } from 'react';
import { Slider, Switch, Tab, Tabs } from '@udixio/ui-react';
import {
  setMotionPolicy,
  watchMotionPolicy,
} from '@/components/motion/motionPolicy';

/** The sections of the page in reading order: each id is a section of the page, each label a tab of the bar. */
export const STEP3_SECTIONS = [
  { id: 'slice', label: 'The slice' },
  { id: 'spring', label: 'The spring' },
  { id: 'html-writing', label: 'HTML writing' },
  { id: 'scale', label: 'The scale' },
] as const;

/** The stops of Speed, slowest first. The slider's value is the index of a stop, so the uneven stops are evenly spaced marks. */
const SPEED_STOPS = [0, 0.25, 0.5, 1, 2, 4] as const;
/** The stop at the start: 1×. */
const START_STOP = 3;
/** The variable of the time factor of the motions under the page's main element. */
const SCALE_VARIABLE = '--udx-motion-scale';
/** The slack, in px, of a section's landing on its scroll margin: a smooth scroll ends within a pixel of it. */
const LANDING_SLACK_PX = 1;
/** The columns of section 1/4 on a narrow screen, in the order of their tabs. */
const SLICE_VIEWS = ['html', 'react'] as const;

const SPEED_MARKS = SPEED_STOPS.map((stop, index) => ({
  value: index,
  label: String(stop),
}));

/** The value of Speed, as the slider shows it: the stop of an index, with the sign of a multiplier. */
function formatSpeed(index: number): string {
  return `${SPEED_STOPS[index]}×`;
}

/**
 * The index of the section the reader is in: the last one whose top has reached its scroll margin, the line the sticky bar
 * leaves below it (scroll-mt-36), or the first.
 */
function currentSection(): number {
  let current = 0;
  STEP3_SECTIONS.forEach(({ id }, index) => {
    const section = document.getElementById(id);
    if (!section) return;
    const line = Number.parseFloat(getComputedStyle(section).scrollMarginTop);
    if (section.getBoundingClientRect().top <= line + LANDING_SLACK_PX) {
      current = index;
    }
  });
  return current;
}

/** The sticky bar: Reduced motion and Speed in a first row, the section navigation in a second one from md up. */
export function MotionFixtureStep3Bar() {
  const [reduced, setReduced] = useState(false);
  const [current, setCurrent] = useState(0);
  const [speed, setSpeed] = useState<number>(START_STOP);

  // The switch follows the policy of the page, whoever writes it (the rail's button too).
  useEffect(() => watchMotionPolicy(setReduced), []);

  useEffect(() => {
    const sync = () => setCurrent(currentSection());
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    return () => window.removeEventListener('scroll', sync);
  }, []);

  useEffect(() => {
    document
      .querySelector('main')
      ?.style.setProperty(SCALE_VARIABLE, String(SPEED_STOPS[speed]));
  }, [speed]);

  const goTo = (index: number | null) => {
    if (index === null) return;
    const instant =
      reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(STEP3_SECTIONS[index].id)?.scrollIntoView({
      behavior: instant ? 'instant' : 'smooth',
      block: 'start',
    });
    setCurrent(index);
  };

  return (
    <div className="sticky top-16 z-10 border-b border-outline-variant bg-surface min-[600px]:top-0">
      <div className="flex flex-col px-4 md:px-6">
        <div className="flex items-center gap-4 py-3 md:justify-end md:gap-6">
          <div className="flex shrink-0 items-center gap-3">
            <span
              id="step3-reduced-label"
              className="text-label-large text-on-surface"
            >
              Reduced<span className="max-md:sr-only"> motion</span>
            </span>
            <Switch
              checked={reduced}
              onCheckedChange={setMotionPolicy}
              aria-labelledby="step3-reduced-label"
            />
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-none">
            <span
              id="step3-speed-label"
              className="shrink-0 text-label-large text-on-surface"
            >
              Speed <span className="tabular-nums">{formatSpeed(speed)}</span>
            </span>
            <Slider
              className="min-w-0 flex-1 md:w-44 md:flex-none"
              aria-labelledby="step3-speed-label"
              min={0}
              max={SPEED_STOPS.length - 1}
              marks={SPEED_MARKS}
              value={speed}
              valueFormatter={formatSpeed}
              onChange={setSpeed}
            />
          </div>
        </div>
        <div className="hidden md:block">
          <Tabs
            variant="secondary"
            className="w-full"
            selectedTab={current}
            onSelectedTabChange={goTo}
          >
            {STEP3_SECTIONS.map(({ id, label }) => (
              <Tab key={id} label={label} />
            ))}
          </Tabs>
        </div>
      </div>
    </div>
  );
}

/** The HTML or React column of section 1/4, on a narrow screen. It writes the view on the columns' element. */
export function MotionFixtureStep3Views() {
  const [view, setView] = useState<number | null>(0);

  useEffect(() => {
    document
      .querySelector('[data-slice-columns]')
      ?.setAttribute('data-view', SLICE_VIEWS[view ?? 0]);
  }, [view]);

  return (
    <div className="md:hidden">
      <Tabs
        variant="secondary"
        selectedTab={view}
        onSelectedTabChange={setView}
      >
        <Tab label="HTML" />
        <Tab label="React" />
      </Tabs>
    </div>
  );
}

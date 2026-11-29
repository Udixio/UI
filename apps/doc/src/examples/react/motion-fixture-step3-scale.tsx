// The scale of the step 3/8 demo (spec §9.4): one rise of 120 px under each writing, at the same setting. The new writing,
// `data-motion-presence`, runs through `attach`; the old one, `data-motion`, through `motion()`. Both keep their distance and
// halve their time at 0.5: the scale is a speed, and no writing has an amplitude. Replay mounts both cards afresh and reads each
// one from the animation that moves it: the distance it travels and the time it takes, as its run plays them. The section sets its
// own scale on its grid, so Speed in the bar does not reach it. Not a documentation example.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Tab, Tabs } from '@udixio/ui-react';
import { watchMotionPolicy } from '@/components/motion/motionPolicy';
import { Figure } from './motion-fixture-step3-figure';

/** The rise of both cards, in px: large on purpose. */
const RISE_PX = 120;
/** The rise of both cards, one motion for either writing: it starts RISE_PX below its rest and ends at rest. */
const RISE = 'rise-120';

defineMotion(RISE, {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: RISE_PX },
    { opacity: 1, y: 0 },
  ],
});

/** The settings of the section, in the order of its tabs. */
const SCALES = [1, 0.5, 0.25] as const;
/** The cards of the section: the new writing, then the old one. */
const CARDS = [
  {
    id: 'new',
    name: 'Durations (the new writing)',
    writing: { 'data-motion-presence': RISE },
  },
  {
    id: 'legacy',
    name: 'Durations (the old writing, amplitude gone)',
    writing: { 'data-motion': RISE },
  },
] as const;
/** The top of a card at rest in its stage, and the ticks of the rule, in px from the stage's top: its rest, half the rise, the rise. */
const REST_TOP = 24;
const TICKS = [0, RISE_PX / 2, RISE_PX];
/** A reading that finds no rise on a card gives up after this many ms. */
const MAX_MS = 4000;

/** A card's figures after a replay: the distance it travels, in px, and the time it takes, in ms. */
interface Figures {
  readonly distance: number;
  readonly time: number;
}

/** The vertical part of a translate value: "0px 120px" is 120, and "0px" is 0. */
function yOf(value: unknown): number {
  return Number.parseFloat(String(value ?? '0').split(/\s+/)[1] ?? '0') || 0;
}

/**
 * The rise of a card as its run plays it: the travel between the first and the last translate keyframe of the animation that moves it,
 * and the duration of that animation. Undefined while the card has no such animation.
 */
function riseOf(card: HTMLElement): Figures | undefined {
  for (const animation of card.getAnimations()) {
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect)) continue;
    const frames = effect.getKeyframes();
    const first = (frames[0] as Record<string, unknown> | undefined)?.translate;
    const last = (
      frames[frames.length - 1] as Record<string, unknown> | undefined
    )?.translate;
    const time = effect.getComputedTiming().duration;
    if (first !== undefined && last !== undefined && typeof time === 'number') {
      return {
        distance: Math.round(Math.abs(yOf(first) - yOf(last))),
        time: Math.round(time),
      };
    }
  }
  return undefined;
}

/**
 * Reads each card's rise at the first frame where every card has one (or until MAX_MS), then gives the figures in order. Returns the
 * function that stops the reading.
 */
function measure(
  cards: readonly HTMLElement[],
  done: (figures: (Figures | undefined)[]) => void,
): () => void {
  const started = performance.now();
  let frame = 0;
  const step = () => {
    const figures = cards.map((card) => riseOf(card));
    if (
      figures.every((figure) => figure !== undefined) ||
      performance.now() - started >= MAX_MS
    ) {
      done(figures);
    } else {
      frame = requestAnimationFrame(step);
    }
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/** A figure's value as the readout shows it: the number, or a dash before the first replay. */
function valueOf(figure: Figures | undefined, key: keyof Figures): string {
  return figure === undefined ? '—' : String(figure[key]);
}

/** The scale section: one rise under each writing, a tab for the setting, and a Replay that reads both cards. */
export function MotionFixtureStep3Scale() {
  const [reduced, setReduced] = useState(false);
  const [tab, setTab] = useState(0);
  const [replays, setReplays] = useState(0);
  const [figures, setFigures] = useState<readonly (Figures | undefined)[]>([]);
  const cards = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => watchMotionPolicy(setReduced), []);

  // A replay mounts both cards afresh: the reading starts after the commit, on the new elements.
  useEffect(() => {
    if (replays === 0) return undefined;
    const elements = cards.current.filter(
      (card): card is HTMLElement => card !== null,
    );
    return measure(elements, setFigures);
  }, [replays]);

  const replay = () => {
    setFigures([]);
    setReplays((count) => count + 1);
  };

  const choose = (index: number | null) => {
    if (index === null || index === tab) return;
    setTab(index);
    setFigures([]);
  };

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface px-2">
        <Tabs
          variant="secondary"
          selectedTab={tab}
          onSelectedTabChange={choose}
        >
          {SCALES.map((value) => (
            <Tab key={value} label={String(value)} />
          ))}
        </Tabs>
        <Button label="Replay" disabled={reduced} onClick={replay} />
        <p className="text-body-small text-on-surface-variant">
          This section sets its own scale; Speed in the bar does not apply here.
        </p>
      </div>
      <div
        className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-8"
        style={{ '--udx-motion-scale': String(SCALES[tab]) } as CSSProperties}
      >
        {CARDS.map((card, index) => (
          <section
            key={card.id}
            aria-labelledby={'scale-' + card.id}
            className="flex min-w-0 flex-col gap-4"
          >
            <h3
              id={'scale-' + card.id}
              className="text-title-medium text-on-surface"
            >
              {card.name}
            </h3>
            <div className="relative h-64 rounded-3xl bg-surface-container-low">
              <div
                aria-hidden="true"
                className="absolute left-4 w-px bg-outline-variant"
                style={{ top: REST_TOP, height: RISE_PX }}
              />
              {TICKS.map((tick) => (
                <div
                  key={tick}
                  className="absolute left-4 flex -translate-y-1/2 items-center gap-2"
                  style={{ top: REST_TOP + tick }}
                >
                  <span
                    aria-hidden="true"
                    className="h-px w-3 bg-outline-variant"
                  />
                  <span className="text-label-small text-on-surface-variant">
                    {tick} px
                  </span>
                </div>
              ))}
              <div
                key={card.id + '-' + replays}
                ref={(element: HTMLDivElement | null) => {
                  cards.current[index] = element;
                }}
                {...card.writing}
                className="absolute top-6 left-24 flex h-20 w-40 items-center justify-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
              >
                Card
              </div>
            </div>
            {!reduced && (
              <dl className="grid grid-cols-2 gap-3">
                <Figure
                  name="distance"
                  label="Distance"
                  value={valueOf(figures[index], 'distance')}
                  unit="px"
                />
                <Figure
                  name="time"
                  label="Time"
                  value={valueOf(figures[index], 'time')}
                  unit="ms"
                />
              </dl>
            )}
          </section>
        ))}
        {reduced && (
          <p className="text-body-medium text-on-surface-variant md:col-span-2">
            Reduced motion is on: both cards appear without travelling. Turn it
            off to compare.
          </p>
        )}
      </div>
      {!reduced && (
        <div className="flex flex-col gap-2 text-body-medium text-on-surface">
          <p>
            A setting between 0 and 1 now means a faster motion, not a smaller
            one.
          </p>
          <p className="text-body-small text-on-surface-variant">
            Answered on 29 November: durations. The amplitude rule is gone, in
            both writings.
          </p>
        </div>
      )}
    </div>
  );
}

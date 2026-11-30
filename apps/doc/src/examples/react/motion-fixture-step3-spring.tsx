// The spring of a held state, in the step 3/8 demo (spec §9.2 and §9.6): three cards play the same hover, one candidate each: A, the
// registry's own WAAPI path; B, the JavaScript spring; C, the sampled spring (motion-fixture-step3-tweens.ts). "Interrupt at 40 %" runs
// the three at once, interrupts each on the frame nearest to 40 % of its hover, and reads the scale of each card frame by frame: its
// trace, its velocity before and after the interruption, and "Kept", the velocity after as a share of the same spring left to itself.
// A run starts and interrupts in an animation frame, on the clock the animations run on, so that the candidates and the analytic spring
// share one clock. Not a documentation example.
import { useEffect, useReducer, useRef, useState } from 'react';
import {
  defineMotion,
  springParams,
  type MotionScheme,
  type SpringParams,
  type SpringRef,
  type StateTween,
} from '@udixio/motion';
import { setStateTween, stateTween } from '@udixio/motion/engine';
import {
  springOffset,
  springSettleTime,
  springVelocity,
} from '@udixio/motion/layout';
import { Button, Motion, Switch, Tab, Tabs } from '@udixio/ui-react';
import { watchMotionPolicy } from '@/components/motion/motionPolicy';
import { ProgressTrace } from '@/components/motion/ProgressTrace';
import type {
  TraceSample,
  TraceWindow,
} from '@/components/motion/traceGeometry';
import {
  cardTween,
  giveCardTween,
  jsSpringTween,
  sampledSpringTween,
} from './motion-fixture-step3-tweens';
import { Figure } from './motion-fixture-step3-figure';

/** The scale of a card at rest. */
const REST = 1;
/** The scale of the hover: large on purpose, so that the spring is seen (spec §9.2). */
const HOVER = 1.12;
/** The share of the hover at which a run interrupts it: 40 % of the way from rest to the hover. */
const INTERRUPT_SHARE = 0.4;
/** A return is settled within this distance of rest, in scale units. */
const SETTLE_EPSILON = 0.001;
/** The longest spring time searched for the interruption, in seconds. */
const MAX_SECONDS = 5;
/** A reference that moves less than this over a frame gives no "Kept". */
const MIN_REFERENCE = 1e-9;
/** The trace shows the last second of the motion, up to the end of the run. */
const TRACE_SECONDS = 1;
/** The pause before a repeated run, in ms. */
const REPEAT_PAUSE_MS = 600;
/** A run whose card has not left rest on its first frame starts again, at most this many times. */
const MAX_RESTARTS = 2;
/** A run whose frames came slower than this many a second reads its "Kept" as approximate. */
const SMOOTH_FPS = 50;

defineMotion('spring-fast', { keyframes: { scale: HOVER } });
defineMotion('spring-default', {
  keyframes: { scale: HOVER },
  timing: 'spring.default.spatial',
});

/** The two springs of the page: the hover's motion for each tab, and the spring it plays. */
const SPRINGS = [
  {
    label: "Fast (a state's default)",
    motion: 'spring-fast',
    timing: 'spring.fast.spatial',
  },
  {
    label: 'Default',
    motion: 'spring-default',
    timing: 'spring.default.spatial',
  },
] as const satisfies readonly {
  label: string;
  motion: string;
  timing: SpringRef;
}[];

/** The candidates. Each one is the tween of its card; A has none, so the registry plays its card by its own WAAPI path. */
const CANDIDATES: readonly {
  id: string;
  name: string;
  cost: string;
  tween: StateTween | undefined;
  shipped: boolean;
}[] = [
  {
    id: 'A',
    name: 'A · linear() easing',
    cost: 'What ships. Restarts at zero velocity.',
    tween: undefined,
    shipped: false,
  },
  {
    id: 'B',
    name: 'B · JavaScript spring',
    cost: 'Keeps its velocity. One frame loop per moving state.',
    tween: jsSpringTween,
    shipped: false,
  },
  {
    id: 'C',
    name: 'C · sampled spring',
    cost: 'Keeps its velocity. Still a WAAPI animation.',
    tween: sampledSpringTween,
    shipped: true,
  },
];

/**
 * A card's scale at one animation frame, `ms` on the frames' clock, and whether one of its animations was still pending there: a
 * pending animation has no start time yet, so the scale read is its first keyframe's, not the one its spring has reached.
 */
interface Sample {
  readonly ms: number;
  readonly scale: number;
  readonly pending: boolean;
}

/** What a card reads from its frames around the interruption. "Kept" is undefined where the reference does not move. */
interface Readings {
  readonly before: number;
  readonly after: number;
  readonly kept: number | undefined;
}

/** A spring that moves a scale from `from` to `to`, starting with `velocity`, in scale units per second of its own time. */
interface ScaleSpring {
  readonly params: SpringParams;
  readonly from: number;
  readonly to: number;
  readonly velocity: number;
}

/** The velocity of a spring `seconds` after it starts, in scale units per second of its own time. */
function velocityAt(spring: ScaleSpring, seconds: number): number {
  return springVelocity(
    spring.params,
    spring.from - spring.to,
    spring.velocity,
    seconds,
  );
}

/** The interruption of a run: the frame it falls on, and the spring continued from the state it is in there. */
interface Interruption {
  readonly index: number;
  readonly seconds: number;
  readonly continuation: ScaleSpring;
}

/** A run: the three hovers from one frame, their samples, the interruption and the readings of each card. */
interface Run {
  readonly speed: number;
  readonly origin: number;
  readonly hover: ScaleSpring;
  /** The end of the trace, in the spring's own seconds: the end of its return. */
  readonly span: number;
  readonly samples: Sample[][];
  interruption: Interruption | undefined;
  endAt: number | undefined;
  readings: (Readings | undefined)[] | undefined;
  /** Whether a card started late in the frames its readings use: its figures would be wrong, so none is shown. */
  late: boolean;
  done: boolean;
}

/** The motion scheme of the document, as the player reads it. */
function schemeOf(): MotionScheme {
  return document.documentElement.dataset.motionScheme === 'standard'
    ? 'standard'
    : 'expressive';
}

/** The speed of the page: the time factor `--udx-motion-scale` of its main element, 1 where it is not set. */
function speedOf(): number {
  const main = document.querySelector('main') ?? document.documentElement;
  const value = Number.parseFloat(
    getComputedStyle(main).getPropertyValue('--udx-motion-scale'),
  );
  return Number.isFinite(value) ? Math.max(0, value) : 1;
}

/** The scale of a spring `seconds` after it starts, in its own time. */
function scaleAt(spring: ScaleSpring, seconds: number): number {
  return (
    spring.to +
    springOffset(
      spring.params,
      spring.from - spring.to,
      spring.velocity,
      seconds,
    )
  );
}

/** The scale of a card as it shows now: its computed `scale`, 1 at rest. */
function scaleOf(card: HTMLElement | null): number {
  if (card === null) return REST;
  const value = getComputedStyle(card).scale;
  return value === 'none' ? REST : Number.parseFloat(value);
}

/** A card's sample of the frame at `ms`. */
function sampleOf(card: HTMLElement | null, ms: number): Sample {
  return {
    ms,
    scale: scaleOf(card),
    pending:
      card?.getAnimations().some((animation) => animation.pending) ?? false,
  };
}

/**
 * Whether a card started late in the frames the readings use, from the first frame of the run to the one after the interruption: one
 * of its animations was still pending (the browser had not started it yet, as when frames are not committed in time), or it had not
 * left rest on the first frame.
 */
function isLate(run: Run, index: number): boolean {
  return run.samples.some(
    (samples) =>
      samples[1]?.scale === REST ||
      samples.slice(1, index + 2).some((sample) => sample.pending),
  );
}

/** The time of the document's timeline: the clock of the animations, in the frame that runs now. */
function timelineNow(): number {
  return Number(document.timeline.currentTime);
}

/**
 * Whether the frame at `ms` is the one a run interrupts on: the frame nearest to 40 % of the way from rest to the hover. A state
 * changes only at a frame, so the frame that holds is the one whose scale is nearest to that target; the frame after it is predicted
 * from the interval of the last one, and the frames before it were judged already.
 */
function isInterruptionFrame(run: Run, ms: number, interval: number): boolean {
  if (run.speed === 0) return true;
  const target = REST + (HOVER - REST) * INTERRUPT_SHARE;
  const at = (time: number) =>
    scaleAt(run.hover, (time - run.origin) / 1000 / run.speed);
  return Math.abs(at(ms) - target) <= Math.abs(at(ms + interval) - target);
}

/** The first moment, in the spring's own seconds, at which its scale is `level` or beyond; undefined if it never is. */
function reachTime(spring: ScaleSpring, level: number): number | undefined {
  for (let ms = 0; ms <= MAX_SECONDS * 1000; ms++) {
    if (scaleAt(spring, ms / 1000) >= level) return ms / 1000;
  }
  return undefined;
}

/** The hover of a card from rest, as its spring plays it. */
function hoverOf(timing: SpringRef): ScaleSpring {
  return {
    params: springParams(timing, schemeOf()),
    from: REST,
    to: HOVER,
    velocity: 0,
  };
}

/** The hover of a run, and where its trace ends, in the spring's own seconds. */
function planOf(timing: SpringRef): Pick<Run, 'hover' | 'span'> | undefined {
  const hover = hoverOf(timing);
  const seconds = reachTime(hover, REST + (HOVER - REST) * INTERRUPT_SHARE);
  if (seconds === undefined) return undefined;
  const settle = springSettleTime(
    hover.params,
    scaleAt(hover, seconds) - REST,
    velocityAt(hover, seconds),
    SETTLE_EPSILON,
  );
  return { hover, span: seconds + settle };
}

/** The interruption applied at `ms`: the spring as it is there, continued to rest from that state. */
function interruptionOf(run: Run, index: number, ms: number): Interruption {
  const seconds = run.speed === 0 ? 0 : (ms - run.origin) / 1000 / run.speed;
  return {
    index,
    seconds,
    continuation: {
      params: run.hover.params,
      from: scaleAt(run.hover, seconds),
      to: REST,
      velocity: velocityAt(run.hover, seconds),
    },
  };
}

/** The frames a second of a run, from its first frame to its last one: under SMOOTH_FPS, its readings are approximate. */
function framesPerSecond(run: Run): number | undefined {
  const frames = run.samples[0];
  const last = frames[frames.length - 1];
  if (frames.length < 2 || last.ms <= run.origin) return undefined;
  return (frames.length - 1) / ((last.ms - run.origin) / 1000);
}

/**
 * The readings of each card: the velocity before the interruption and after it, in scale per second, and "Kept", the change over the
 * first frame after the interruption as a share of the change the continuation makes over the same frame.
 */
function readingsOf(run: Run): (Readings | undefined)[] | undefined {
  const interruption = run.interruption;
  if (run.speed === 0 || interruption === undefined) return undefined;
  const { index, continuation } = interruption;
  return run.samples.map((samples) => {
    const before = samples[index - 1];
    const at = samples[index];
    const after = samples[index + 1];
    if (before === undefined || at === undefined || after === undefined)
      return undefined;
    const frame = (after.ms - at.ms) / 1000;
    const change = after.scale - at.scale;
    const reference =
      scaleAt(continuation, frame / run.speed) - continuation.from;
    return {
      before: (at.scale - before.scale) / ((at.ms - before.ms) / 1000),
      after: change / frame,
      kept:
        Math.abs(reference) > MIN_REFERENCE ? change / reference : undefined,
    };
  });
}

/** The curve of a card over its run, in seconds of its spring: nothing is drawn at speed 0. */
function curveOf(run: Run, samples: Sample[]): TraceSample[] {
  if (run.speed === 0) return [];
  return samples.map(({ ms, scale }) => ({
    seconds: (ms - run.origin) / 1000 / run.speed,
    value: scale,
  }));
}

/** The seconds a trace spans: its last second up to the end of the run, or the first second before a run. */
function windowOf(run: Run | undefined): TraceWindow {
  if (run === undefined) return { start: 0, end: TRACE_SECONDS };
  return { start: Math.max(0, run.span - TRACE_SECONDS), end: run.span };
}

const formatVelocity = (value: number | undefined) =>
  value === undefined ? '—' : value.toFixed(2);

const formatKept = (kept: number | undefined, approximate: boolean) =>
  kept === undefined
    ? '—'
    : `${approximate ? '≈ ' : ''}${Math.round(kept * 100)} %`;

/** The spring of a held state: three cards, the controls of a run, and the readings of its interruption. */
export function MotionFixtureStep3Spring() {
  const [reduced, setReduced] = useState(false);
  const [tab, setTab] = useState(0);
  const [repeat, setRepeat] = useState(false);
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const runRef = useRef<Run | undefined>(undefined);
  const runs = useRef(0);
  const frame = useRef<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const tabRef = useRef(0);
  const repeatRef = useRef(false);
  const reducedRef = useRef(false);
  const restarts = useRef(0);

  /** Dispatches a pointer enter or leave to each card: the events the hover trigger reads. */
  const pointer = (type: 'pointerenter' | 'pointerleave') => {
    for (const card of cards.current)
      card?.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse' }));
  };

  /** Ends a run: its readings are final, and a repeated run is planned. */
  const finish = (run: Run) => {
    run.done = true;
    restarts.current = 0;
    runs.current += 1;
    if (repeatRef.current && !reducedRef.current)
      timer.current = window.setTimeout(runNow, REPEAT_PAUSE_MS);
  };

  /** One animation frame of a run: the samples of the frame, the interruption on the frame nearest to 40 %, the end of the run. */
  const step = () => {
    frame.current = undefined;
    const run = runRef.current;
    if (run === undefined || run.done) return;
    const ms = timelineNow();
    const interval = ms - run.samples[0][run.samples[0].length - 1].ms;
    run.samples.forEach((samples, index) => {
      samples.push(sampleOf(cards.current[index] ?? null, ms));
    });
    if (
      run.samples[0].length === 2 &&
      restarts.current < MAX_RESTARTS &&
      run.samples.some((samples) => samples[1].scale === REST)
    ) {
      // A card that has not left rest on its first frame started late: its figures would be wrong, so the run starts again.
      restarts.current += 1;
      pointer('pointerleave');
      runRef.current = undefined;
      frame.current = requestAnimationFrame(begin);
      redraw();
      return;
    }
    if (
      run.interruption === undefined &&
      isInterruptionFrame(run, ms, interval)
    ) {
      run.interruption = interruptionOf(run, run.samples[0].length - 1, ms);
      run.endAt =
        ms +
        springSettleTime(
          run.interruption.continuation.params,
          run.interruption.continuation.from - REST,
          run.interruption.continuation.velocity,
          SETTLE_EPSILON,
        ) *
          1000 *
          run.speed;
      pointer('pointerleave');
    }
    if (
      run.interruption !== undefined &&
      run.readings === undefined &&
      run.samples[0].length > run.interruption.index + 1
    ) {
      run.late = isLate(run, run.interruption.index);
      run.readings = readingsOf(run);
    }
    if (run.endAt !== undefined && ms >= run.endAt) finish(run);
    else frame.current = requestAnimationFrame(step);
    redraw();
  };

  /** The first frame of a run: the cards start from rest, and the frames follow. */
  const begin = () => {
    frame.current = undefined;
    const speed = speedOf();
    const plan = planOf(SPRINGS[tabRef.current].timing);
    if (plan === undefined) return;
    const origin = timelineNow();
    const run: Run = {
      speed,
      origin,
      ...plan,
      samples: CANDIDATES.map(() => [
        { ms: origin, scale: REST, pending: false },
      ]),
      interruption: undefined,
      endAt: undefined,
      readings: undefined,
      late: false,
      done: false,
    };
    runRef.current = run;
    pointer('pointerenter');
    frame.current = requestAnimationFrame(step);
    redraw();
  };

  /** Starts a run in the next frame, unless one is running. */
  function runNow() {
    const run = runRef.current;
    if (
      reducedRef.current ||
      frame.current !== undefined ||
      (run !== undefined && !run.done)
    )
      return;
    restarts.current = 0;
    frame.current = requestAnimationFrame(begin);
  }

  /** Stops what runs: the frames, the repeat, and the hover of the cards, which is given back. */
  const stop = () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const run = runRef.current;
    if (run !== undefined && !run.done) {
      run.done = true;
      pointer('pointerleave');
      runRef.current = undefined;
    }
    redraw();
  };

  const choose = (index: number | null) => {
    if (index === null || index === tabRef.current) return;
    stop();
    tabRef.current = index;
    setTab(index);
  };

  const toggleRepeat = (on: boolean) => {
    repeatRef.current = on;
    setRepeat(on);
    if (on) runNow();
  };

  useEffect(
    () =>
      watchMotionPolicy((on) => {
        reducedRef.current = on;
        setReduced(on);
        if (on) stop();
      }),
    [],
  );

  useEffect(() => {
    CANDIDATES.forEach((candidate, index) => {
      const card = cards.current[index];
      if (card) giveCardTween(card, candidate.tween);
    });
    const previous = stateTween();
    setStateTween(cardTween);
    return () => {
      stop();
      // The page's tween, or null when the page chose none: stateTween() is undefined for null.
      setStateTween(previous ?? null);
    };
  }, []);

  const run = runRef.current;
  const state = run === undefined ? 'idle' : run.done ? 'done' : 'running';
  const marks =
    run?.interruption !== undefined && run.speed > 0
      ? [run.interruption.seconds]
      : [];
  const caption =
    run === undefined
      ? "Press Interrupt at 40 % to draw this card's scale over its run."
      : 'The scale over the last second of the run; the line marks the interruption.';
  const rate = run === undefined ? undefined : framesPerSecond(run);
  const approximate = rate !== undefined && rate < SMOOTH_FPS;

  return (
    <div
      className="flex w-full flex-col gap-6"
      data-run-state={state}
      data-runs={runs.current}
    >
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface px-2">
        <Tabs
          variant="secondary"
          selectedTab={tab}
          onSelectedTabChange={choose}
        >
          {SPRINGS.map((spring) => (
            <Tab key={spring.motion} label={spring.label} />
          ))}
        </Tabs>
        <Button
          label="Interrupt at 40 %"
          disabled={reduced}
          onClick={runNow}
          className="w-full md:w-auto"
        />
        <div className="flex items-center gap-3">
          <span
            id="spring-repeat-label"
            className="text-label-large text-on-surface"
          >
            Repeat
          </span>
          <Switch
            checked={repeat}
            onCheckedChange={toggleRepeat}
            aria-labelledby="spring-repeat-label"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-4">
        {CANDIDATES.map((candidate, index) => {
          const readings = run?.late ? undefined : run?.readings?.[index];
          return (
            <div
              key={candidate.id}
              data-candidate={candidate.id}
              className="flex min-w-0 flex-col gap-4"
            >
              <div className="flex flex-col">
                <div className="flex h-8 items-center">
                  {candidate.shipped && (
                    <p className="rounded-full bg-surface-container-highest px-3 py-1 text-label-medium text-on-surface-variant">
                      Shipped
                    </p>
                  )}
                </div>
                <p className="text-title-medium text-on-surface">
                  {candidate.name}
                </p>
                <p className="min-h-10 text-body-small text-on-surface-variant">
                  {candidate.cost}
                </p>
              </div>
              <div className="grid h-48 place-items-center rounded-3xl bg-surface-container-low">
                <Motion
                  as="article"
                  ref={(element: HTMLElement | null) => {
                    cards.current[index] = element;
                  }}
                  hover={SPRINGS[tab].motion}
                  tabIndex={0}
                  className="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
                >
                  Hover me
                </Motion>
              </div>
              {!reduced && (
                <div className="flex h-56 flex-col gap-3">
                  <ProgressTrace
                    size="compact"
                    samples={
                      run === undefined ? [] : curveOf(run, run.samples[index])
                    }
                    window={windowOf(run)}
                    from={REST}
                    to={HOVER}
                    fromLabel="Rest"
                    toLabel="Hover"
                    marks={marks}
                    label={`The scale of ${candidate.name} over the run`}
                    caption={caption}
                  />
                  <dl className="grid shrink-0 grid-cols-3 gap-3">
                    <Figure
                      name="before"
                      label="Velocity before"
                      value={formatVelocity(readings?.before)}
                      unit="/s"
                    />
                    <Figure
                      name="after"
                      label="Velocity after"
                      value={formatVelocity(readings?.after)}
                      unit="/s"
                    />
                    <Figure
                      name="kept"
                      label="Kept"
                      value={formatKept(readings?.kept, approximate)}
                    />
                  </dl>
                </div>
              )}
            </div>
          );
        })}
        {reduced && (
          <p className="flex h-56 items-start text-body-medium text-on-surface-variant md:col-span-3">
            Nothing springs under reduced motion: a state is held and given back
            at once. Turn it off to compare.
          </p>
        )}
      </div>
      {!reduced && (
        <div className="flex flex-col gap-1 text-body-small text-on-surface-variant">
          {run?.late && (
            <p>
              The browser started an animation late in this run, so it was not
              measured: run it again.
            </p>
          )}
          {rate !== undefined && rate < SMOOTH_FPS && (
            <p>
              Frames were irregular in this run ({Math.round(rate)} per second):
              read these as approximate.
            </p>
          )}
          <p>
            Kept compares each card with the same spring left to itself: 100 %
            is a spring that never lost its velocity.
          </p>
        </div>
      )}
      <div className="flex flex-col gap-2 text-body-medium text-on-surface">
        <p>
          C ships in the states entry, as springStateTween, installed by
          default: it keeps the velocity and stays a WAAPI animation.
        </p>
        <p>
          WAAPI plays the motions, with anime.js kept for the SVG morph and the
          easings.
        </p>
      </div>
    </div>
  );
}

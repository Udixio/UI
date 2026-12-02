// The five figures of the step 4/8 fixture (spec §8.2, D3): each one replays its motion from a ReplayButton, and ElementTrace draws
// the curve that play made. Under reduced motion a figure drops its traces and shows one sentence in their place. Not a documentation example.
import { useId, useRef, useState, type ReactNode } from 'react';
import { defineMotion } from '@udixio/motion';
import {
  animateStyle,
  type AnimateStyleOptions,
  type StyleKeyframe,
} from '@udixio/motion/animate';
import type { MotionSource } from '@udixio/motion';
import { Motion, Slider } from '@udixio/ui-react';
import { ElementTrace, REDUCED_SENTENCE } from './ElementTrace';
import { ReplayButton } from './ReplayButton';
import { useReducedMotion } from './useReducedMotion';

/** The hover of the axes figure's card: it lifts on y while the pointer is over it. */
defineMotion('step4-lift-y', { keyframes: { y: -8 } });

/** The shape of every target of the figures: a tile in the theme's container colours. */
const TILE =
  'grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container';

/**
 * The shell of a figure: its title and replay, the sentence that says what to look at, the stage its targets and controls sit
 * on, and the traces that draw their curves beside it.
 */
interface FigureProps {
  id: string;
  title: string;
  sentence: string;
  onReplay: () => void;
  stage: ReactNode;
  traces: ReactNode;
}

function Figure({ id, title, sentence, onReplay, stage, traces }: FigureProps) {
  const reduced = useReducedMotion();
  return (
    <section
      data-step4-figure={id}
      data-trace-scope
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id={`${id}-title`}
          className="min-w-0 text-title-large text-on-surface"
        >
          {title}
        </h2>
        <div className="shrink-0">
          <ReplayButton onClick={onReplay} />
        </div>
      </div>
      <p className="max-w-[60ch] text-body-medium text-on-surface-variant">
        {sentence}
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-4">{stage}</div>
        <div className="flex flex-col gap-4 self-start">
          {reduced ? (
            <p className="text-body-medium text-on-surface-variant">
              {REDUCED_SENTENCE}
            </p>
          ) : (
            traces
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Plays a motion on a target as a manual play that ends at rest, so that nothing is kept, and that dispatches the events
 * the traces record from. A target that is not mounted plays nothing.
 */
function replay(
  element: HTMLElement | null,
  what: StyleKeyframe[] | MotionSource,
  options: AnimateStyleOptions = {},
): void {
  if (element === null) return;
  animateStyle(element, what, {
    ...options,
    atEnd: 'release',
    events: true,
  });
}

const ENTRY: StyleKeyframe[] = [{ x: -48 }, { x: 0 }];

/** Two axes: an entry on x, replayed, and a hover on y, both on one card. */
export function AxesFigure() {
  const card = useRef<HTMLDivElement>(null);
  return (
    <Figure
      id="axes"
      title="Two axes"
      sentence="Replay enters the card on x; hovering it lifts it on y. Each axis has its own curve, and the hover does not move the entry."
      onReplay={() =>
        replay(card.current, ENTRY, { timing: 'spring.default.spatial' })
      }
      stage={
        <Motion
          as="div"
          ref={card}
          hover="step4-lift-y"
          data-step4-target="axes"
          className={TILE}
        >
          Card
        </Motion>
      }
      traces={
        <>
          <ElementTrace
            start="replay"
            target="[data-step4-target='axes']"
            property="x"
            from={-48}
            to={0}
            fromLabel="Off"
            toLabel="Rest"
            label="Translate x of the card, frame by frame"
            invitation="Replay: the card enters on x, and its curve is drawn here."
          />
          <ElementTrace
            target="[data-step4-target='axes']"
            property="y"
            from={0}
            to={-8}
            fromLabel="Rest"
            toLabel="Hover"
            label="Translate y of the card, frame by frame"
            invitation="Hover the card, then leave before it settles: the mark is where the pointer left."
          />
        </>
      }
    />
  );
}

const TIMING_BY: StyleKeyframe[] = [
  { opacity: 0, y: 24 },
  { opacity: 1, y: 0 },
];
/** The seconds both traces of the timing figure span: one time axis for the opacity and the spring of y. */
const SHARED_SPAN = 1.2;

/** Timing by key: the opacity on a 100 ms curve, the translation on the default spring, on one time axis. */
export function TimingByFigure() {
  const box = useRef<HTMLDivElement>(null);
  return (
    <Figure
      id="timing-by"
      title="Timing by key"
      sentence="The opacity runs on a 100 ms curve and y on the default spring. Both traces share one time axis, so the fade ends long before the spring settles."
      onReplay={() =>
        replay(box.current, TIMING_BY, {
          timing: 'spring.default.spatial',
          timingBy: { opacity: { duration: 100, easing: 'linear' } },
        })
      }
      stage={
        <div ref={box} data-step4-target="timing-by" className={TILE}>
          Box
        </div>
      }
      traces={
        <>
          <ElementTrace
            start="replay"
            target="[data-step4-target='timing-by']"
            property="opacity"
            from={0}
            to={1}
            fromLabel="Hidden"
            toLabel="Shown"
            label="Opacity of the box, frame by frame"
            invitation="Replay: the opacity curve is drawn here."
            span={SHARED_SPAN}
          />
          <ElementTrace
            start="replay"
            target="[data-step4-target='timing-by']"
            property="y"
            from={24}
            to={0}
            fromLabel="Start"
            toLabel="Rest"
            label="Translate y of the box, frame by frame"
            invitation="Replay: the spring curve of y is drawn here, on the same axis."
            span={SHARED_SPAN}
          />
        </>
      }
    />
  );
}

/** The offset of the keyframe where the easing starts, and the duration of the motion, in ms. */
const KEY_OFFSET = 0.4;
const KEYFRAMES_MS = 800;
const KEYFRAMES: StyleKeyframe[] = [
  { scale: 1, offset: 0 },
  { scale: 1.12, offset: KEY_OFFSET, easing: 'ease-out' },
  { scale: 1, offset: 1 },
];

/** Keyframes: three keyframes placed by offset, one easing, and a mark where the second one falls. */
export function KeyframesFigure() {
  const box = useRef<HTMLDivElement>(null);
  return (
    <Figure
      id="keyframes"
      title="Keyframes"
      sentence="Three keyframes at 0, 40 % and 100 %. The easing of the second keyframe applies to the way to the last one. The mark is the 40 % offset."
      onReplay={() =>
        replay(box.current, {
          keyframes: KEYFRAMES,
          timing: { duration: KEYFRAMES_MS, easing: 'linear' },
        })
      }
      stage={
        <div ref={box} data-step4-target="keyframes" className={TILE}>
          Box
        </div>
      }
      traces={
        <ElementTrace
          start="replay"
          target="[data-step4-target='keyframes']"
          property="scale"
          from={1}
          to={1.12}
          fromLabel="Rest"
          toLabel="Peak"
          label="Scale of the box, frame by frame, with the offset of the second keyframe"
          invitation="Replay: the curve is drawn here, with its mark at 40 %."
          ticks={[(KEY_OFFSET * KEYFRAMES_MS) / 1000]}
        />
      }
    />
  );
}

const PASSES: StyleKeyframe[] = [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }];

/** Iterations and alternate: three passes, every second one played back. */
export function IterationsFigure() {
  const box = useRef<HTMLDivElement>(null);
  return (
    <Figure
      id="iterations"
      title="Iterations and alternate"
      sentence="Three passes. With alternate, each second pass plays back, so its easing runs the other way: the curve is no longer the same on the way up and on the way down."
      onReplay={() =>
        replay(box.current, PASSES, {
          timing: { duration: 400, easing: 'ease-in' },
          iterations: 3,
          alternate: true,
        })
      }
      stage={
        <div ref={box} data-step4-target="iterations" className={TILE}>
          Box
        </div>
      }
      traces={
        <ElementTrace
          start="replay"
          target="[data-step4-target='iterations']"
          property="scale"
          from={1}
          to={1.12}
          fromLabel="Rest"
          toLabel="Peak"
          label="Scale of the box over three passes, frame by frame"
          invitation="Replay: the three passes are drawn here."
        />
      }
    />
  );
}

const SPRING_PASSES: StyleKeyframe[] = [
  { scale: 1 },
  { scale: 1.12 },
  { scale: 1 },
];
const SPRING_START = { stiffness: 300, dampingRatio: 0.8 };

/** A free spring beside the default spring token, with its stiffness and damping ratio on two sliders. */
export function SpringFigure() {
  const token = useRef<HTMLDivElement>(null);
  const free = useRef<HTMLDivElement>(null);
  const [stiffness, setStiffness] = useState(SPRING_START.stiffness);
  const [dampingRatio, setDampingRatio] = useState(SPRING_START.dampingRatio);
  const stiffnessLabel = useId();
  const dampingLabel = useId();
  return (
    <Figure
      id="spring"
      title="A free spring"
      sentence="The token and a spring of your own, given by its stiffness and its damping ratio. Move the sliders, then replay."
      onReplay={() => {
        replay(token.current, SPRING_PASSES, {
          timing: 'spring.default.spatial',
        });
        replay(free.current, SPRING_PASSES, {
          timing: { stiffness, dampingRatio },
        });
      }}
      stage={
        <>
          <div ref={token} data-step4-target="spring-token" className={TILE}>
            Token
          </div>
          <div ref={free} data-step4-target="spring-free" className={TILE}>
            Free spring
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span
                id={stiffnessLabel}
                className="text-label-large text-on-surface"
              >
                Stiffness
              </span>
              <span className="text-label-large text-on-surface-variant">
                {stiffness}
              </span>
            </div>
            <Slider
              aria-labelledby={stiffnessLabel}
              min={50}
              max={1000}
              step={10}
              value={stiffness}
              onChange={setStiffness}
            />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span
                id={dampingLabel}
                className="text-label-large text-on-surface"
              >
                Damping ratio
              </span>
              <span className="text-label-large text-on-surface-variant">
                {dampingRatio.toFixed(2)}
              </span>
            </div>
            <Slider
              aria-labelledby={dampingLabel}
              min={0.2}
              max={1}
              step={0.05}
              value={dampingRatio}
              onChange={setDampingRatio}
              valueFormatter={(value) => value.toFixed(2)}
            />
          </div>
        </>
      }
      traces={
        <>
          <ElementTrace
            start="replay"
            target="[data-step4-target='spring-token']"
            property="scale"
            from={1}
            to={1.12}
            fromLabel="Rest"
            toLabel="Peak"
            label="Scale of the token spring, frame by frame"
            invitation="Replay: the curve of spring.default.spatial is drawn here."
          />
          <ElementTrace
            start="replay"
            target="[data-step4-target='spring-free']"
            property="scale"
            from={1}
            to={1.12}
            fromLabel="Rest"
            toLabel="Peak"
            label="Scale of the free spring, frame by frame"
            invitation="Replay: the curve of the free spring is drawn here."
          />
        </>
      }
    />
  );
}

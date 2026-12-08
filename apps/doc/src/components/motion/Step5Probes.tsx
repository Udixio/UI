// The probes of the new model on the step 5a fixture, for the checks that the trigger figures do not make (the step 5c plan, Task 7, gaps
// G1 to G3): an item a React parent adds after the first commit, and the items of the server HTML (G1); a panel re-rendered during its
// entry (G2); and the travel of a presence at three scales, in its React reading (G3; its HTML reading is in step5-triggers.astro).
// Not a documentation example.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Motion } from '@udixio/ui-react';
import { TILE } from './step5-figures';
import { rise120 } from './step5-motions';

/** The re-renders of the overlay probe: one every `TICK_MS` while its panel is open, so that they fall in its entry. */
const TICKS = 10;
const TICK_MS = 30;
/** The parallax of the scroll probe: it drifts from 48 px below its place to 48 px above it. */
const PARALLAX = { keyframes: [{ y: 48 }, { y: -48 }] };
const PANEL =
  'rounded-xl border border-outline-variant bg-surface-container-low p-4 text-on-surface';

/**
 * G1: an item a parent adds after the first commit, and the items of the server HTML. The parent reads the newest item in its layout
 * effect: the first frame it is given, before the browser paints.
 */
export function AppendedItems() {
  const [added, setAdded] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const item = list.current?.lastElementChild;
    if (!(item instanceof HTMLElement) || added === 0) return;
    const style = getComputedStyle(item);
    item.setAttribute(
      'data-first-frame',
      `${style.opacity}|${style.translate}`,
    );
  }, [added]);

  return (
    <div
      className="flex flex-col items-start gap-6"
      data-step5-probe="appended"
    >
      <Button
        label="Add an item"
        size="small"
        variant="tonal"
        onClick={() => setAdded((value) => value + 1)}
      />
      <ul
        ref={list}
        data-probe-part="added"
        className="grid w-full max-w-xs gap-2"
      >
        {Array.from({ length: added }, (_, index) => (
          <Motion key={index} as="li" presence="rise" className={PANEL}>
            Added item {index + 1}
          </Motion>
        ))}
      </ul>
      <ul data-probe-part="hydrated" className="grid w-full max-w-xs gap-2">
        <Motion as="li" presence="rise" className={PANEL}>
          Server item 1
        </Motion>
        <Motion as="li" presence="rise" className={PANEL}>
          Server item 2
        </Motion>
      </ul>
    </div>
  );
}

/**
 * G2 and O8: a panel that re-renders during its entry, with a parallax of its own, and a restore target that changes with each render:
 * the earlier opener until the last re-render, then the latest one. Its ticks are the re-renders; the panel's motion and the parallax
 * are the two animations the probe reads. The exit must move focus to the latest opener, the one its function returns when the exit starts.
 */
export function OverlayProbe() {
  const [open, setOpen] = useState(false);
  const [ticks, setTicks] = useState(0);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const earlier = useRef<HTMLDivElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const restoreFocus = () =>
    (ticks >= TICKS ? latest.current : earlier.current)?.querySelector(
      'button',
    ) ?? null;

  useEffect(() => {
    if (!open || ticks >= TICKS) return undefined;
    const timer = setTimeout(() => setTicks((value) => value + 1), TICK_MS);
    return () => clearTimeout(timer);
  }, [open, ticks]);

  return (
    <div className="flex flex-col items-start gap-6" data-step5-probe="overlay">
      <Button
        label="Open the panel"
        size="small"
        variant="tonal"
        onClick={() => {
          setTicks(0);
          setOpen(true);
        }}
      />
      <div className="flex gap-2">
        <div ref={earlier} data-probe-part="earlier-opener">
          <Button label="Earlier opener" size="small" variant="tonal" />
        </div>
        <div ref={latest} data-probe-part="latest-opener">
          <Button label="Latest opener" size="small" variant="tonal" />
        </div>
      </div>
      <Motion
        id="probe-panel"
        presence={{ enter: 'rise', restoreFocus }}
        present={open}
        data-ticks={ticks}
        className={`${PANEL} w-full max-w-xs`}
      >
        <p className="text-title-medium">Panel</p>
        <Button
          label="Close"
          size="small"
          variant="text"
          onClick={() => setOpen(false)}
        />
      </Motion>
      <div
        ref={setScroller}
        id="probe-scroller"
        className="h-96 w-full max-w-xs overflow-auto rounded-xl border border-outline-variant"
      >
        <div className="relative h-[80rem]">
          <Motion
            id="probe-scroll"
            scroll={
              scroller
                ? { motion: PARALLAX, container: scroller }
                : { motion: PARALLAX }
            }
            className={`${PANEL} absolute top-8 w-full`}
          >
            <p className="text-title-medium">Parallax</p>
          </Motion>
        </div>
      </div>
    </div>
  );
}

/**
 * G3, the React reading: a card that a presence shows and hides, with a rise of 120 px. Its test sets the time factor of the probe and
 * reads the travel and the time of each entry.
 */
export function TravelReact() {
  const [shown, setShown] = useState(false);
  return (
    <div
      className="flex flex-col items-start gap-6"
      data-step5-probe="travel-react"
    >
      <Button
        label={shown ? 'Hide the card' : 'Show the card'}
        size="small"
        variant="tonal"
        onClick={() => setShown((value) => !value)}
      />
      <Motion
        as="div"
        presence={rise120}
        present={shown}
        data-step5-target="travel-react"
        className={TILE}
      >
        Card
      </Motion>
    </div>
  );
}

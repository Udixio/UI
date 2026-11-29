// Test fixture (tests/motion-step3-react.browser.test.mjs): the React cases of the motion slice, on the unlisted page
// /motion/fixtures/step3-react. Not a documentation example.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Motion, type MotionControls } from '@udixio/ui-react';
import '@udixio/motion/engine';
import '@udixio/motion/presets';

/** The re-renders of the overlay case: one every `TICK_MS` while its panel is open, so they fall in its entry. */
const TICKS = 10;
const TICK_MS = 30;
/** The parallax of the scroll case: it drifts from 48 px below its place to 48 px above it. */
const PARALLAX = { keyframes: [{ y: 48 }, { y: -48 }] };
const PANEL =
  'rounded-xl border border-outline-variant bg-surface-container-low p-4 text-on-surface';

export function MotionFixtureStep3React() {
  return (
    <div className="grid gap-8" data-fixture="step3-react">
      <HoverAndPress />
      <AddedItems />
      <Overlay />
      <Bindings />
    </div>
  );
}

/** A3: a hover and a press on an article, the four holds of the arbitration. */
function HoverAndPress() {
  return (
    <section id="case-a3" className="flex flex-col items-start gap-4">
      <Motion
        as="article"
        hover={{ keyframes: { scale: 1.04 } }}
        press="dip"
        className={`${PANEL} w-full max-w-xs`}
      >
        <p className="text-title-medium">Hover and press</p>
      </Motion>
    </section>
  );
}

/** F3: an item appended after the first commit; F4: the items of the server HTML, hydrated with their presence. */
function AddedItems() {
  const [added, setAdded] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  // The parent reads the newest item in its layout effect: the first frame it is given, before the browser paints.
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
    <>
      <section id="case-f3" className="flex flex-col items-start gap-4">
        <Button
          label="Add"
          size="small"
          variant="tonal"
          onClick={() => setAdded((value) => value + 1)}
        />
        <ul
          ref={list}
          data-fixture-part="added"
          className="grid w-full max-w-xs gap-2"
        >
          {Array.from({ length: added }, (_, index) => (
            <Motion key={index} as="li" presence="rise" className={PANEL}>
              Added item {index + 1}
            </Motion>
          ))}
        </ul>
      </section>
      <section id="case-f4" className="flex flex-col items-start gap-4">
        <ul data-fixture-part="hydrated" className="grid w-full max-w-xs gap-2">
          <Motion as="li" presence="rise" className={PANEL}>
            Server item 1
          </Motion>
          <Motion as="li" presence="rise" className={PANEL}>
            Server item 2
          </Motion>
        </ul>
      </section>
    </>
  );
}

/** O8: a panel that re-renders during its entry, with a restore target that changes with each render, and a parallax. */
function Overlay() {
  const [open, setOpen] = useState(false);
  const [ticks, setTicks] = useState(0);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const earlier = useRef<HTMLButtonElement>(null);
  const latest = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || ticks >= TICKS) return undefined;
    const timer = setTimeout(() => setTicks((value) => value + 1), TICK_MS);
    return () => clearTimeout(timer);
  }, [open, ticks]);

  return (
    <section id="case-o8" className="flex flex-col items-start gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          label="Open the panel"
          size="small"
          variant="tonal"
          onClick={() => {
            setTicks(0);
            setOpen(true);
          }}
        />
        <Button
          ref={earlier}
          label="Earlier opener"
          size="small"
          variant="outlined"
        />
        <Button
          ref={latest}
          label="Latest opener"
          size="small"
          variant="outlined"
        />
      </div>
      <Motion
        id="o8-panel"
        presence="rise"
        present={open}
        data-ticks={ticks}
        restoreFocus={() => (ticks >= TICKS ? latest.current : earlier.current)}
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
        id="o8-scroller"
        className="h-96 w-full max-w-xs overflow-auto rounded-xl border border-outline-variant"
      >
        <div className="relative h-[80rem]">
          <Motion
            id="o8-scroll"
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
    </section>
  );
}

/** X1: a legacy name with a new hover, and whether each binding is there; X4: a legacy name with a new presence. */
function Bindings() {
  const [shown, setShown] = useState(false);
  const [bound, setBound] = useState({ legacy: false, hover: false });
  const legacy = useRef<MotionControls>(null);

  // The legacy binding is there at mount. The hover's binds when its trigger's module lands, so it is read at the hover's start.
  useEffect(() => {
    setBound((value) => ({
      ...value,
      legacy: legacy.current?.getBinding() !== undefined,
    }));
  }, []);

  return (
    <>
      <section id="case-x1" className="flex flex-col items-start gap-4">
        <Motion
          as="div"
          name="fade"
          hover={{ keyframes: { y: -4 } }}
          motionRef={legacy}
          onMotionStart={(event) => {
            if (event.detail.trigger === 'hover') {
              setBound((value) => ({
                ...value,
                hover: legacy.current?.binding('hover') !== undefined,
              }));
            }
          }}
          data-legacy-binding={String(bound.legacy)}
          data-hover-binding={String(bound.hover)}
          className={`${PANEL} w-full max-w-xs`}
        >
          <p className="text-title-medium">Legacy fade, new hover</p>
        </Motion>
      </section>
      <section id="case-x4" className="flex flex-col items-start gap-4">
        <Button
          label={shown ? 'Hide the rise' : 'Show the rise'}
          size="small"
          variant="tonal"
          onClick={() => setShown((value) => !value)}
        />
        <Motion
          as="div"
          name="fade"
          presence="rise"
          present={shown}
          id="x4-card"
          className={`${PANEL} w-full max-w-xs`}
        >
          <p className="text-title-medium">Legacy fade, new rise</p>
        </Motion>
      </section>
    </>
  );
}

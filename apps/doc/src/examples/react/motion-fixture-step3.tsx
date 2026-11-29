// The slice of the step 3/8 demo, in React (spec §9.1): the cards enter with `rise` and leave with `fade`, written apart; each lifts
// on hover and dips on press; each holds a parallax image of its panel; a live line reads the registry under the card. The HTML
// reading is motion-fixture-step3.html. Shown on the unlisted page /motion/fixtures/step3-slice, not a documentation example.
import { useEffect, useRef, useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { claimsOf } from '@udixio/motion/engine';
import '@udixio/motion/presets';
import { Button, Motion, Presence } from '@udixio/ui-react';

// The hover of a card: a verbless motion of the page. The HTML reading defines the same spec under the same name.
defineMotion('lift', { keyframes: { scale: 1.04 } });

/** The cards at the start: the same five as the HTML reading. */
const START_CARDS = 5;
/** The line of a card that no claim moves. */
const SCALE_AT_REST = 'scale: at rest';

/** The line of the registry for a card: the claims on its scale, the top one first. */
function scaleLine(card: Element | null): string {
  if (!(card instanceof HTMLElement)) return SCALE_AT_REST;
  const claims = claimsOf(card)
    .claims()
    .filter((claim) => claim.channel === 'scaleX')
    .sort((a, b) => b.level - a.level);
  if (claims.length === 0) return SCALE_AT_REST;
  return `scale: ${claims.map((claim) => `${claim.source} (${claim.level})`).join(' over ')}`;
}

/** The slice: Add and Remove, the hint, the scrolling pane of cards, and the live line under it. */
export function MotionFixtureStep3Slice() {
  const [ids, setIds] = useState(() =>
    Array.from({ length: START_CARDS }, (_, index) => index + 1),
  );
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const [line, setLine] = useState(SCALE_AT_REST);
  const lastId = useRef(START_CARDS);

  // Each frame, the card under the pointer or the focus is read: a change of its claims shows at once.
  useEffect(() => {
    if (!panel) return undefined;
    let shown = SCALE_AT_REST;
    let frame = 0;
    const sync = () => {
      const text = scaleLine(
        panel.querySelector('article:hover, article:focus-visible'),
      );
      if (text !== shown) {
        shown = text;
        setLine(text);
      }
      frame = requestAnimationFrame(sync);
    };
    sync();
    return () => cancelAnimationFrame(frame);
  }, [panel]);

  const add = () => {
    lastId.current += 1;
    const id = lastId.current;
    setIds((list) => [...list, id]);
  };
  // Removing the last card: Presence keeps it until its exit (fade) has played.
  const remove = () => setIds((list) => list.slice(0, -1));

  // The parallax image drifts with the scroll of the panel, not of the page.
  const scroll = panel
    ? { motion: 'parallax', container: panel }
    : { motion: 'parallax' };

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex gap-2">
          <Button size="small" label="Add" onClick={add} />
          <Button
            size="small"
            variant="outlined"
            label="Remove"
            onClick={remove}
          />
        </div>
        <p className="text-body-small text-on-surface-variant">
          Scroll the list: each image drifts.
        </p>
      </div>
      <div
        ref={setPanel}
        id="step3-react-panel"
        className="h-80 w-full overflow-y-auto rounded-3xl bg-surface-container-low p-4"
      >
        <div className="grid gap-3">
          <Presence>
            {ids.map((id) => (
              <Motion
                key={id}
                as="article"
                presence={{ enter: 'rise', exit: 'fade' }}
                hover="lift"
                press="dip"
                tabIndex={0}
                className="flex items-center gap-4 rounded-2xl bg-surface-container-high p-4"
              >
                <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-primary-container">
                  <Motion
                    as="div"
                    scroll={scroll}
                    className="h-40 w-full bg-linear-to-b from-tertiary-container via-primary-container to-secondary-container"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-title-medium text-on-surface">Card {id}</p>
                  <p className="text-body-medium text-on-surface-variant">
                    A line of the card, beside its image.
                  </p>
                </div>
              </Motion>
            ))}
          </Presence>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none sticky bottom-0 h-10 bg-linear-to-t from-surface-container-low to-transparent"
        />
      </div>
      <div className="flex min-h-6 items-center gap-2">
        <span className="text-label-medium text-on-surface-variant">
          Registry
        </span>
        <p
          id="step3-react-live"
          className={`font-mono text-body-medium ${line === SCALE_AT_REST ? 'text-on-surface-variant' : 'text-on-surface'}`}
        >
          {line}
        </p>
      </div>
    </div>
  );
}

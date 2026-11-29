// The HTML writing of the step 3/8 demo (spec §9.3): the same list written the old way and the new way, each with its markup above it,
// then a third block on what the old writing cannot say. The lists and the cards are live, their markup is written out as text. The
// `li` and `article` elements are native: they are the elements that move, and their attributes are the writing under test. The buttons
// are Udixio components. Not a documentation example.
import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import '@udixio/motion/presets';
import { Button } from '@udixio/ui-react';

// The hover and the press of the third block: the same motions as the slice defines under the same names.
defineMotion('lift', { keyframes: { scale: 1.04 } });

/** The items of both lists at the start. */
const START_ITEMS = 3;
/** The most items a list holds: the New list mounts them all and shows the first ones the count gives. */
const MAX_ITEMS = 6;
/** The cards of the third block, in reading order. */
const CARDS = ['Card 1', 'Card 2'];
/** The markup of each writing, as the page shows it. */
const TODAY_MARKUP = '<li data-motion="slide reflow">';
const NEW_MARKUP = '<li data-motion-presence="rise" data-motion="reflow">';
const LAYOUT_MARKUP = '<li data-motion-presence="rise" data-motion-layout>';
const CARD_MARKUP =
  '<article data-motion-hover="lift" data-motion-press="dip" data-motion-presence-exit="fade">';
/** The classes of a markup line, and of an item of a list. */
const MARKUP =
  'rounded-xl bg-surface-container-highest p-3 font-mono text-body-medium';
/** The markup blocks of Today and New: one height, so that the two lists start on the same line. */
const MARKUP_BLOCK = MARKUP + ' min-h-36';
const ITEM =
  'rounded-2xl bg-surface-container-high p-4 text-body-large text-on-surface';

/** The HTML writing: one pair of buttons drives both lists, then the cards of the third block with their own button. */
export function MotionFixtureStep3Writing() {
  const [count, setCount] = useState(START_ITEMS);
  const [shown, setShown] = useState(CARDS.length);

  return (
    <div className="flex w-full flex-col gap-10">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="small"
          label="Add to both"
          disabled={count === MAX_ITEMS}
          onClick={() => setCount((value) => Math.min(MAX_ITEMS, value + 1))}
        />
        <Button
          size="small"
          variant="outlined"
          label="Remove from both"
          disabled={count === 0}
          onClick={() => setCount((value) => Math.max(0, value - 1))}
        />
      </div>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <section
          aria-labelledby="writing-today"
          className="flex min-w-0 flex-col gap-4"
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3
              id="writing-today"
              className="text-title-medium text-on-surface"
            >
              Today
            </h3>
            <span className="text-label-medium text-on-surface-variant">
              old writing: not slowed above 1×
            </span>
          </div>
          <p className={MARKUP_BLOCK + ' text-on-surface'}>{TODAY_MARKUP}</p>
          <ul className="m-0 grid list-none gap-2 p-0">
            {Array.from({ length: count }, (_, index) => (
              <li key={index} data-motion="slide reflow" className={ITEM}>
                Item {index + 1}
              </li>
            ))}
          </ul>
        </section>
        <section
          aria-labelledby="writing-new"
          className="flex min-w-0 flex-col gap-4"
        >
          <h3 id="writing-new" className="text-title-medium text-on-surface">
            New
          </h3>
          <div className={MARKUP_BLOCK + ' flex flex-col gap-2'}>
            <p className="m-0 text-on-surface">{NEW_MARKUP}</p>
            <p className="m-0 flex flex-wrap items-baseline gap-x-3 text-on-surface-variant">
              <span className="text-label-medium">at step 5/8</span>
              {LAYOUT_MARKUP}
            </p>
          </div>
          <ul className="m-0 grid list-none gap-2 p-0">
            {Array.from({ length: MAX_ITEMS }, (_, index) => (
              <li
                key={index}
                data-motion-presence="rise"
                data-motion="reflow"
                hidden={index >= count}
                className={ITEM}
              >
                Item {index + 1}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section aria-labelledby="writing-cannot" className="flex flex-col gap-4">
        <h3 id="writing-cannot" className="text-title-medium text-on-surface">
          What the old writing cannot say
        </h3>
        <p className={MARKUP + ' text-on-surface'}>{CARD_MARKUP}</p>
        <div className="grid gap-3 md:grid-cols-2">
          {CARDS.map((card, index) => (
            <article
              key={card}
              tabIndex={0}
              hidden={index >= shown}
              data-motion-hover="lift"
              data-motion-press="dip"
              data-motion-presence-exit="fade"
              className="rounded-2xl bg-surface-container-high p-4 text-title-medium text-on-surface"
            >
              {card}
            </article>
          ))}
        </div>
        <div>
          <Button
            size="small"
            variant="outlined"
            label={shown === 0 ? 'Show both' : 'Remove one'}
            onClick={() =>
              setShown((value) => (value === 0 ? CARDS.length : value - 1))
            }
          />
        </div>
      </section>
    </div>
  );
}

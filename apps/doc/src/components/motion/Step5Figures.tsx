// The React readings of the trigger figures of the step 5a fixture (spec §8, D2). Each one holds its target, its control and its trace;
// the HTML reading beside it is the same element written with data-motion-* attributes, in step5-triggers.astro. Not a documentation
// example.
import { useState } from 'react';
import { Button, Motion, Switch } from '@udixio/ui-react';
import { ElementTrace } from './ElementTrace';
import { breathe, dim, glide, lift, pulse } from './step5-motions';
import {
  BOX,
  ITEM,
  LAYOUT_BUTTON,
  STAGGER_ITEMS,
  TILE,
  TRACES,
  controlSelector,
  targetName,
  targetSelector,
} from './step5-figures';

/** Focus: the button lifts while it has the focus, and its trace draws the lift. */
export function FocusReact() {
  const name = targetName('focus', 'react');
  return (
    <>
      <Motion
        as="button"
        focus={lift}
        data-step5-target={name}
        className={TILE}
      >
        Button
      </Motion>
      <ElementTrace {...TRACES.focus} target={targetSelector(name)} />
    </>
  );
}

/** App states: a switch turns the state on, and the tile is dimmed for as long as it holds. */
export function StatesReact() {
  const [busy, setBusy] = useState(false);
  const name = targetName('states', 'react');
  return (
    <>
      <Switch checked={busy} onCheckedChange={setBusy} aria-label="Busy" />
      <Motion
        as="div"
        states={{ busy: dim }}
        state={busy ? 'busy' : null}
        data-step5-target={name}
        className={TILE}
      >
        Tile
      </Motion>
      <ElementTrace {...TRACES.states} target={targetSelector(name)} />
    </>
  );
}

/** Hold: false: the pulse plays once on the hover and ends at rest, even while the pointer stays on the button. */
export function HoldFalseReact() {
  const name = targetName('hold-false', 'react');
  return (
    <>
      <Motion
        as="button"
        hover={{ motion: pulse, hold: false }}
        data-step5-target={name}
        className={TILE}
      >
        Button
      </Motion>
      <ElementTrace {...TRACES['hold-false']} target={targetSelector(name)} />
    </>
  );
}

/** On change: each change of the watched value plays the pulse; the button changes it. */
export function ChangeReact() {
  const [count, setCount] = useState(0);
  const name = targetName('change', 'react');
  return (
    <>
      <Button
        label="Change the value"
        onClick={() => setCount((value) => value + 1)}
      />
      <Motion
        as="p"
        change={{ motion: pulse, watch: count }}
        data-step5-target={name}
        className="text-title-medium text-on-surface"
      >
        Text
      </Motion>
      <ElementTrace {...TRACES.change} target={targetSelector(name)} />
    </>
  );
}

/** In view: the card rises when it enters the view; it plays again each time it does. */
export function InViewReact() {
  const name = targetName('in-view', 'react');
  return (
    <>
      <Motion
        as="div"
        inView={{ motion: 'rise', once: false }}
        data-step5-target={name}
        className={TILE}
      >
        Card
      </Motion>
      <ElementTrace {...TRACES['in-view']} target={targetSelector(name)} />
    </>
  );
}

/** Stagger: the items rise one after another; the traces of the first and the last item share one time axis. */
export function StaggerReact() {
  const first = targetName('stagger', 'react', 'first');
  const last = targetName('stagger', 'react', 'last');
  return (
    <>
      <ul className="flex flex-col gap-2">
        {STAGGER_ITEMS.map((item) => (
          <Motion
            key={item}
            as="li"
            inView={{ motion: 'rise', once: false }}
            stagger="normal"
            data-step5-target={
              item === STAGGER_ITEMS[0]
                ? first
                : item === STAGGER_ITEMS[STAGGER_ITEMS.length - 1]
                  ? last
                  : undefined
            }
            className={ITEM}
          >
            Item {item}
          </Motion>
        ))}
      </ul>
      <ElementTrace
        {...TRACES.stagger}
        label="Translate y of the first item, frame by frame"
        target={targetSelector(first)}
      />
      <ElementTrace
        {...TRACES.stagger}
        label="Translate y of the last item, frame by frame"
        target={targetSelector(last)}
      />
    </>
  );
}

/** Split: the words of the heading rise as pieces; the button changes the watched value that plays them. */
export function SplitReact() {
  const [count, setCount] = useState(0);
  const name = targetName('split', 'react');
  return (
    <>
      <Button
        label="Change the value"
        onClick={() => setCount((value) => value + 1)}
      />
      <Motion
        as="p"
        change={{ motion: 'rise', watch: count }}
        split="words"
        data-step5-target={name}
        className="text-title-medium text-on-surface"
      >
        Words rise as pieces of the heading
      </Motion>
      <ElementTrace {...TRACES.split} target={targetSelector(name)} />
    </>
  );
}

/** Pointer: the place of the pointer across the tile drives its glide, and the trace draws the sweep of the pointer. */
export function PointerReact() {
  const name = targetName('pointer', 'react');
  return (
    <>
      <Motion
        as="div"
        pointer={{ motion: glide, axis: 'x' }}
        data-step5-target={name}
        className={TILE}
      >
        Tile
      </Motion>
      <ElementTrace {...TRACES.pointer} target={targetSelector(name)} />
    </>
  );
}

/** Loop: the switch pauses the breathing; the trace follows the breathing while it runs, from the switch, and stops with the pause. */
export function LoopReact() {
  const [paused, setPaused] = useState(true);
  const name = targetName('loop', 'react');
  const control = 'loop-react';
  return (
    <>
      <Switch
        checked={paused}
        onCheckedChange={setPaused}
        aria-label="Pause the loop"
        data-step5-control={control}
      />
      <Motion
        as="div"
        looping={{ motion: breathe, paused }}
        data-step5-target={name}
        className={TILE}
      >
        Tile
      </Motion>
      <ElementTrace
        {...TRACES.loop}
        control={controlSelector(control)}
        target={targetSelector(name)}
      />
    </>
  );
}

/** Layout: the middle box flies to the front and back again, and the other two make room for it; the trace draws each flight. */
export function LayoutReact() {
  const [front, setFront] = useState(false);
  const name = targetName('layout', 'react');
  const order = front ? ['B', 'A', 'C'] : ['A', 'B', 'C'];
  return (
    <>
      <Button
        label={front ? LAYOUT_BUTTON.back : LAYOUT_BUTTON.front}
        onClick={() => setFront((value) => !value)}
      />
      <div className="flex gap-2">
        {order.map((letter) => (
          <Motion
            key={letter}
            as="div"
            layout
            data-step5-target={letter === 'B' ? name : undefined}
            className={BOX}
          >
            {letter}
          </Motion>
        ))}
      </div>
      <ElementTrace {...TRACES.layout} target={targetSelector(name)} />
    </>
  );
}

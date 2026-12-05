// The React reading of the ten scenarios of the step 5b fixture (spec §8, D2; the parity table §7.2). Each figure shows its control, its card
// and its readout, and the shared module says what the card and the readout are. Not a documentation example.
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Button,
  Card,
  Motion,
  Presence,
  Switch,
  type MotionControls,
} from '@udixio/ui-react';
import { attachmentsOf } from '@udixio/motion';
import {
  BREATHE,
  CARD_CLASS,
  GLIDE,
  LIFT,
  PULSE,
  READOUT_CLASS,
  RISE,
  bindingText,
  countsText,
  namesText,
  observeReadout,
  sameAttachmentText,
  type AdapterFigure,
} from '../../components/motion/step5-adapters';

/** The readout of a figure: written after the element is observed, and again after each event of it. */
function useReadout(describe: (element: Element) => string) {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return observeReadout(element, describe, setText);
  }, [describe]);
  return { ref, text };
}

/** The readout line, as the test reads it. */
function Readout({ text }: { text: string }) {
  return (
    <p data-readout className={READOUT_CLASS}>
      {text}
    </p>
  );
}

/** A1: every trigger on one card, and a switch that removes it through its exit. */
function A1() {
  const [shown, setShown] = useState(true);
  const { ref, text } = useReadout(namesText);
  return (
    <>
      <Switch aria-label="Shown" checked={shown} onCheckedChange={setShown} />
      <Presence>
        {shown && (
          <Motion
            key="card"
            as="div"
            ref={ref}
            data-step5-card="A1-react"
            className={CARD_CLASS}
            presence={RISE}
            change={{ motion: PULSE, watch: 0 }}
            inView={LIFT}
            hover={LIFT}
            focus={LIFT}
            press={LIFT}
            scroll={LIFT}
            pointer={{ motion: GLIDE, axis: 'x' }}
            looping={{ motion: BREATHE, paused: false }}
            layout
            states={{ open: LIFT }}
            state="open"
          >
            Card
          </Motion>
        )}
      </Presence>
      <Readout text={text} />
    </>
  );
}

/** A2 and A7: a card with a held hover, and a change that updates it in place. */
function ChangeFigure({ figure }: { figure: 'A2' | 'A7' }) {
  const [count, setCount] = useState(0);
  const { ref, text } = useReadout(sameAttachmentText);
  return (
    <>
      <Button label="Change" onClick={() => setCount((value) => value + 1)} />
      <Motion
        as="div"
        ref={ref}
        data-step5-card={`${figure}-react`}
        className={CARD_CLASS}
        hover={LIFT}
        change={{ motion: PULSE, watch: count }}
        looping={
          figure === 'A7'
            ? { motion: BREATHE, paused: count % 2 === 1 }
            : undefined
        }
      >
        Card
      </Motion>
      <Readout text={text} />
    </>
  );
}

/** A3: three cards that leave as one cascade, and a switch that removes them. */
function A3() {
  const [shown, setShown] = useState(true);
  return (
    <>
      <Switch aria-label="Shown" checked={shown} onCheckedChange={setShown} />
      <Presence>
        {shown &&
          [0, 1, 2].map((item) => (
            <Motion
              key={item}
              as="div"
              data-step5-card={`A3-react-${item}`}
              className={CARD_CLASS}
              presence={RISE}
              stagger="normal"
            >
              Card {item + 1}
            </Motion>
          ))}
      </Presence>
    </>
  );
}

/** A4: a card hidden on the server, and shown with its entry. */
function A4() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Switch aria-label="Shown" checked={shown} onCheckedChange={setShown} />
      <Motion
        as="div"
        data-step5-card="A4-react"
        className={CARD_CLASS}
        presence={RISE}
        present={shown}
      >
        Card
      </Motion>
    </>
  );
}

/** A5 and A6: a painted card that plays no entry, and a card inserted by the switch. A6 has no painted card. */
function Inserted({ figure }: { figure: 'A5' | 'A6' }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Switch aria-label="Shown" checked={shown} onCheckedChange={setShown} />
      {figure === 'A5' && (
        <Motion
          as="div"
          data-step5-card="A5-react-painted"
          className={CARD_CLASS}
          presence={RISE}
        >
          Painted
        </Motion>
      )}
      <Presence>
        {shown && (
          <Motion
            key="late"
            as="div"
            data-step5-card={`${figure}-react-late`}
            className={CARD_CLASS}
            presence={RISE}
          >
            Inserted
          </Motion>
        )}
      </Presence>
    </>
  );
}

/** A8: a card and its child, each with a change, and the counts of the card's own listener. */
function A8() {
  const [count, setCount] = useState(0);
  const [starts, setStarts] = useState(0);
  const [ends, setEnds] = useState(0);
  return (
    <>
      <Button label="Change" onClick={() => setCount((value) => value + 1)} />
      <Motion
        as="div"
        data-step5-card="A8-react"
        className={CARD_CLASS}
        change={{ motion: PULSE, watch: count }}
        onMotionStart={() => setStarts((value) => value + 1)}
        onMotionEnd={() => setEnds((value) => value + 1)}
      >
        <Motion
          as="span"
          data-step5-card="A8-react-child"
          change={{ motion: PULSE, watch: count }}
        >
          Child
        </Motion>
      </Motion>
      <Readout text={countsText(starts, ends)} />
    </>
  );
}

/** A9: a Replay control that plays the change trigger of the card through its controls. */
function A9() {
  const controls = useRef<MotionControls>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    return observeReadout(element, bindingText, setText);
  }, []);
  return (
    <>
      <Button
        label="Replay"
        onClick={() => controls.current?.play({ trigger: 'change' })}
      />
      <Motion
        as="div"
        ref={cardRef}
        data-step5-card="A9-react"
        className={CARD_CLASS}
        change={{ motion: PULSE, watch: 0 }}
        motionRef={controls}
      >
        Card
      </Motion>
      <Readout text={text} />
    </>
  );
}

/** A10: a Udixio Card with a presence and a present flag: the host is the wrapper, the root is the Card. */
function A10() {
  const [shown, setShown] = useState(true);
  return (
    <>
      <Switch aria-label="Shown" checked={shown} onCheckedChange={setShown} />
      <Motion
        as={Card}
        data-step5-card="A10-react"
        presence={RISE}
        present={shown}
      >
        Body
      </Motion>
    </>
  );
}

/** The React reading of one scenario of the fixture. */
export function MotionFixtureStep5AdaptersReact({
  figure,
}: {
  figure: AdapterFigure;
}) {
  switch (figure) {
    case 'A1':
      return <A1 />;
    case 'A2':
    case 'A7':
      return <ChangeFigure figure={figure} />;
    case 'A3':
      return <A3 />;
    case 'A4':
      return <A4 />;
    case 'A5':
    case 'A6':
      return <Inserted figure={figure} />;
    case 'A8':
      return <A8 />;
    case 'A9':
      return <A9 />;
    case 'A10':
      return <A10 />;
  }
}

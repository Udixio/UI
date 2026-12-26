import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';
import { motionPolicy } from '@udixio/motion/policy';
import type { EngineSettings } from './engine';
import type { Kind } from './KindScene';
import { STEP } from './steps';

/** Runs `beats` once, when `on` becomes true for the first time. */
function useOnce(on: boolean, beats: () => () => void) {
  const played = useRef(false);
  useEffect(() => {
    if (!on || played.current) return;
    played.current = true;
    return beats();
    // The beats are those of the first time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
}

const after = (delay: number, beat: () => void) => {
  const timer = setTimeout(beat, delay);
  return () => clearTimeout(timer);
};

/** The hue that the wheel turns to, and the contrast that the tones go through before they come back. */
const HUE = 180;
const CONTRAST = 0.5;

type Page = {
  hue: number;
  /** Whether the reader has set the theme: the page then leaves it alone. */
  touched: boolean;
  setOn: Dispatch<SetStateAction<boolean>>;
  setKind: Dispatch<SetStateAction<Kind | undefined>>;
  setAway: Dispatch<SetStateAction<boolean>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setSettings: Dispatch<SetStateAction<EngineSettings>>;
};

/** What the page does by itself: it uses each component once, when its step comes. The reader can do it again, or do something else. */
export function useBeats(
  step: number,
  { hue, touched, setOn, setKind, setAway, setOpen, setSettings }: Page,
) {
  const taken = useRef(touched);
  taken.current = touched;

  useOnce(true, () => after(1300, () => setOn(true)));
  useOnce(step === STEP.kind, () =>
    after(2600, () => setKind((kind) => kind ?? 'choose')),
  );
  useOnce(step === STEP.wheel, () => {
    if (motionPolicy.reduced) return () => undefined;
    const start = performance.now() + 1500;
    const turn = (now: number) => {
      if (taken.current) return;
      const x = Math.min(1, Math.max(0, (now - start) / 2200));
      const eased = x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
      if (x > 0)
        setSettings((settings) => ({
          ...settings,
          hue: hue + (HUE - hue) * eased,
        }));
      if (x < 1) requestAnimationFrame(turn);
    };
    requestAnimationFrame(turn);
    // The turn goes to its end when the reader scrolls on: the rest of the page wears its color.
    return () => undefined;
  });
  useOnce(step === STEP.tones, () => {
    const to = (contrast: number) => () =>
      !taken.current && setSettings((settings) => ({ ...settings, contrast }));
    after(2200, to(CONTRAST));
    after(4400, to(0));
    // Both always play, so that the page is not left in another contrast.
    return () => undefined;
  });
  useOnce(step === STEP.springs, () => after(1700, () => setAway(true)));
  useOnce(step === STEP.open, () => after(1900, () => setOpen(true)));
}

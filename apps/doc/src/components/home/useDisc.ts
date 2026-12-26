import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/** The box of the disc, in pixels of the stage. */
export type DiscPlace = {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: string;
};

const same = (a: DiscPlace | undefined, b: DiscPlace) =>
  !!a &&
  a.radius === b.radius &&
  (['left', 'top', 'width', 'height'] as const).every(
    (key) => Math.abs(a[key] - b[key]) < 0.5,
  );

type Seen = {
  places: readonly (DiscPlace | undefined)[];
  step: number;
  trip: string;
};

/**
 * The disc goes down the page from component to component. In each scene, one element of a real component is the place of the disc:
 * the handle of the switch, the chosen day. This reads that place in each scene, after each change of `trip` and of `changes`.
 *
 * The disc travels when `trip` changes, and follows its place at once when only `changes` do, or the size of the window. The place, the
 * step and the trip come back together: the layout engine has to see the new trip and the new place in one render, or it plays the
 * trip before this one.
 */
export function useDisc(
  selectors: readonly string[],
  step: number,
  trip: string,
  changes: readonly unknown[],
) {
  const stage = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState<Seen>({ places: [], step, trip });

  const read = useCallback(
    (now?: Omit<Seen, 'places'>) => {
      const box = stage.current?.getBoundingClientRect();
      if (!box) return;
      const next = selectors.map((selector, index) => {
        const target = stage.current?.querySelector<HTMLElement>(
          `[data-scene="${index}"] ${selector}`,
        );
        if (!target) return undefined;
        const { left, top, width, height } = target.getBoundingClientRect();
        return {
          left: left - box.left,
          top: top - box.top,
          width,
          height,
          radius:
            Math.abs(width - height) < 1
              ? '50%'
              : getComputedStyle(target).borderTopLeftRadius,
        };
      });
      setSeen((current) => {
        const still =
          current.places.length === next.length &&
          next.every((place, index) =>
            place ? same(current.places[index], place) : !current.places[index],
          );
        if (
          still &&
          (!now || (now.step === current.step && now.trip === current.trip))
        )
          return current;
        return { ...current, ...now, places: still ? current.places : next };
      });
    },
    [selectors],
  );

  useLayoutEffect(() => {
    read({ step, trip });
    // `changes` is a list of fixed length, that the page gives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [read, step, trip, ...changes]);
  useEffect(() => {
    const again = () => read();
    const observer = new ResizeObserver(again);
    if (stage.current) observer.observe(stage.current);
    document.fonts.ready.then(again);
    return () => observer.disconnect();
  }, [read]);

  return {
    stage,
    places: seen.places,
    place: seen.places[seen.step],
    trip: seen.trip,
  };
}

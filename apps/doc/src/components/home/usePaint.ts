import { type RefObject, useEffect, useRef } from 'react';
import { motionPolicy } from '@udixio/motion/policy';

type Rgb = readonly [number, number, number];
export type Paint = Record<`--${string}`, string>;

const rgb = (hex: string): Rgb =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;
const read = (paint: Paint) =>
  new Map(Object.entries(paint).map(([name, hex]) => [name, rgb(hex)]));

/**
 * Keeps an element in the colors of `paint`, a set of custom properties. They never switch: they go from what is on the screen to the
 * new ones, evenly, over `duration` milliseconds. The server writes the first ones in the style of the element.
 */
export function usePaint(
  target: RefObject<HTMLElement | null>,
  paint: Paint,
  duration: number,
) {
  const shown = useRef<Map<string, Rgb>>(undefined);

  useEffect(() => {
    if (!shown.current) {
      shown.current = read(paint);
      return;
    }
    const from = new Map(shown.current);
    const to = read(paint);
    const length = motionPolicy.reduced ? 0 : duration;
    // One frame ahead: a color that is turned without a stop starts again at each frame, and would otherwise never move.
    const start = performance.now() - 1000 / 60;
    let frame = 0;
    let progress = 0;
    const draw = (now: number) => {
      progress = length
        ? Math.min(1, Math.max(progress, (now - start) / length))
        : 1;
      for (const [name, end] of to) {
        const begin = from.get(name) ?? end;
        const mixed = end.map(
          (channel, index) =>
            begin[index] + (channel - begin[index]) * progress,
        ) as unknown as Rgb;
        shown.current?.set(name, mixed);
        target.current?.style.setProperty(
          name,
          `rgb(${mixed.map(Math.round).join(' ')})`,
        );
      }
      if (progress < 1) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [target, paint, duration]);
}

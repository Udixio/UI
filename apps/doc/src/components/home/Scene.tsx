import { type ReactNode, useRef } from 'react';
import type { DiscPlace } from './useDisc';
import { still } from './look';

/**
 * What the disc belongs to, in one step of the page. It opens out of the disc once the disc has landed, and closes back into it before
 * the disc leaves. On a phone it takes the top of the screen, and the words go under it.
 *
 * What is in it comes with `near`, when the reader gets close to its step.
 */
export function Scene({
  index,
  step,
  near,
  place,
  className = '',
  children,
}: {
  index: number;
  step: number;
  near: boolean;
  place?: DiscPlace;
  className?: string;
  children: ReactNode;
}) {
  const open = index === step;
  // The circle keeps the center that it had when the scene began to open or to close: the disc can move inside of an open scene.
  const from = useRef<{ open: boolean; place?: DiscPlace }>(undefined);
  if (!from.current?.place || from.current.open !== open)
    from.current = { open, place };
  const center = from.current.place;
  const circle = (radius: string) =>
    center &&
    `circle(${radius} at ${center.left + center.width / 2}px ${center.top + center.height / 2}px)`;
  return (
    <div
      data-scene={index}
      inert={!open}
      style={{
        clipPath: circle(
          open
            ? '150cqmax'
            : `${Math.min(center?.width ?? 0, center?.height ?? 0) / 2.2}px`,
        ),
      }}
      className={`pointer-events-none absolute inset-0 transition-[clip-path,visibility] ${still} [&>*]:pointer-events-auto ${open ? 'visible duration-900 delay-450 ease-in' : 'invisible duration-350 ease-out'} ${className}`}
    >
      {near && children}
    </div>
  );
}

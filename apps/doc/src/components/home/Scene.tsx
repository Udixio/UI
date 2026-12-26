import { type ReactNode, useRef } from 'react';
import type { DiscPlace } from './useDisc';
import { still } from './look';

/**
 * What the disc belongs to, in one step of the page. It opens out of the disc once the disc has landed, and closes back into it before
 * the disc leaves. On a phone it takes the top of the screen, and the words go under it.
 */
export function Scene({
  index,
  step,
  place,
  className = '',
  children,
}: {
  index: number;
  step: number;
  place?: DiscPlace;
  className?: string;
  children: ReactNode;
}) {
  const open = index === step;
  // The circle keeps the center that it had when the scene began to open or to close: the disc can move inside of an open scene.
  const from = useRef<{ open: boolean; place?: DiscPlace }>(undefined);
  if (!from.current?.place || from.current.open !== open)
    from.current = { open, place };
  const { left = 0, top = 0, width = 0, height = 0 } = from.current.place ?? {};
  return (
    <div
      data-scene={index}
      inert={!open}
      style={{
        clipPath: `circle(${open ? '150cqmax' : `${Math.min(width, height) / 2.2}px`} at ${left + width / 2}px ${top + height / 2}px)`,
      }}
      className={`pointer-events-none absolute inset-0 transition-[clip-path,visibility] ${still} [&>*]:pointer-events-auto ${open ? 'visible duration-900 delay-450 ease-in' : 'invisible duration-350 ease-out'} ${className}`}
    >
      {children}
    </div>
  );
}

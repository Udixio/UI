import { defineMotion } from '@udixio/motion';
import { defineGesture } from '@udixio/motion/gesture';
import { Motion } from '@udixio/ui-react';
import { shapePath } from '@/lib/m3-shapes';

/** A shape follows the pointer, or the arrow keys, inside the field. Let go, it keeps its speed until its spring stops it. */
defineGesture('home-throw', { type: 'drag', axis: 'both', bounds: 'parent' });

/** A shape springs to its size as the field comes into view. */
defineMotion('home-pop', {
  keyframes: [
    { scale: 0, rotate: -90 },
    { scale: 1, rotate: 0 },
  ],
  timing: 'spring.slow.spatial',
});

const SHAPES = [
  {
    name: 'Clover',
    path: shapePath(4, 0.32, 0),
    place: 'top-[22%] left-[56%] lg:top-[8%] lg:left-[58%]',
    size: 'size-36 lg:size-72',
    color: 'text-primary',
  },
  {
    name: 'Cookie',
    path: shapePath(9, 0.14, 0),
    place: 'top-[36%] left-[5%] lg:top-[52%] lg:left-[44%]',
    size: 'size-32 lg:size-60',
    color: 'text-tertiary',
  },
  {
    name: 'Sun',
    path: shapePath(16, 0.2, 0),
    place: 'top-[46%] left-[64%] lg:top-[38%] lg:left-[79%]',
    size: 'size-28 lg:size-52',
    color: 'text-success',
  },
  {
    name: 'Triangle',
    path: shapePath(3, 0.3, 0),
    place: 'top-[52%] left-[30%] lg:top-[66%] lg:left-[66%]',
    size: 'size-32 lg:size-56',
    color: 'text-secondary-container',
  },
  {
    name: 'Disc',
    path: shapePath(1, 0, 0),
    place: 'top-[29%] left-[36%] lg:top-[14%] lg:left-[48%]',
    size: 'size-16 lg:size-28',
    color: 'text-error',
  },
] as const;

/** Material 3 shapes to throw around: a demonstration of the gestures of `@udixio/motion`. */
export function Playground() {
  return (
    <div
      className="absolute inset-0"
      role="group"
      aria-label="Shapes to move, with the pointer or the arrow keys"
    >
      {SHAPES.map(({ name, path, place, size, color }) => (
        <Motion
          key={name}
          role="img"
          aria-label={name}
          gesture="home-throw"
          inView={{ motion: 'home-pop', amount: 0.3 }}
          stagger="loose"
          className={`absolute cursor-grab rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-on-surface active:z-10 active:cursor-grabbing ${place} ${size} ${color}`}
        >
          <svg
            viewBox="0 0 100 100"
            className="size-full fill-current"
            aria-hidden="true"
          >
            <path d={path} />
          </svg>
        </Motion>
      ))}
    </div>
  );
}

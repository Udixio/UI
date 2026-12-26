import { useEffect, useRef, useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-react';

// A lane waits on the left, hidden by its classes. Its state brings it into the mix, and gives it back when the state ends.
defineMotion('lane-in', { keyframes: { opacity: 1, x: 0 } });

const STEPS = [
  { lane: 'Drums', text: 'Start with the drums: they set the pace.' },
  { lane: 'Bass', text: 'Add the bass, and the groove holds together.' },
  {
    lane: 'Voice',
    text: 'Then the voice, on top of a mix that is ready for it.',
  },
];

export function MotionRecipeScrollStepsReact() {
  const box = useRef<HTMLDivElement>(null);
  const sections = useRef<HTMLElement[]>([]);
  const [step, setStep] = useState(-1);

  // The scroll only chooses the step. The margin has no limit above, so that a step the reader has passed stays reached.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const index = sections.current.indexOf(target as HTMLElement);
          setStep((current) =>
            isIntersecting
              ? Math.max(current, index)
              : Math.min(current, index - 1),
          );
        }
      },
      { root: box.current, rootMargin: '99999px 0px -25% 0px' },
    );
    sections.current.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      role="region"
      aria-label="Build a mix"
      tabIndex={0}
      className="relative h-96 w-full max-w-88 snap-y snap-mandatory overflow-y-auto rounded-3xl bg-surface-container"
    >
      <div
        aria-hidden="true"
        className="sticky top-0 z-10 flex h-48 flex-col justify-center gap-2 overflow-clip bg-surface-container-high px-5"
      >
        {STEPS.map(({ lane }, index) => (
          <Motion
            key={lane}
            states={{ in: 'lane-in' }}
            state={[index <= step && 'in']}
            className="-translate-x-24 rounded-2xl bg-tertiary-container px-4 py-3 text-title-small text-on-tertiary-container opacity-0"
          >
            {lane}
          </Motion>
        ))}
      </div>
      {STEPS.map(({ lane, text }, index) => (
        <section
          key={lane}
          ref={(element) => {
            if (element) sections.current[index] = element;
          }}
          className="flex h-48 snap-end flex-col justify-center gap-1 px-5"
        >
          <p className="text-title-medium text-on-surface">{lane}</p>
          <p className="text-body-medium text-on-surface-variant">{text}</p>
        </section>
      ))}
    </div>
  );
}

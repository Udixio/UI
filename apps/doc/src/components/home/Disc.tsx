import { Motion } from '@udixio/ui-react';
import { MARKED, RIMMED, STEP, TRIP } from './steps';
import type { DiscPlace } from './useDisc';

type DiscProps = {
  step: number;
  place: DiscPlace;
  /** Changes with each trip: the disc then flies to its place. */
  trip: string;
};

/** The disc. It carries nothing. Where it slides under the marks of a scene, the lens draws it, on the same trip (Lens.tsx). */
export function Disc({ step, place: { radius, ...box }, trip }: DiscProps) {
  return (
    <Motion
      aria-hidden="true"
      data-disc
      layout={{
        watch: trip,
        timing: step === STEP.springs ? 'spring.default.spatial' : TRIP,
      }}
      style={{ ...box, borderRadius: radius }}
      className={`absolute bg-(--disc) ${MARKED.includes(step) ? 'opacity-0' : ''} ${RIMMED.includes(step) ? 'ring-4 ring-(--rim)' : ''}`}
    />
  );
}

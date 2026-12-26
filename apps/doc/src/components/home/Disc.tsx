import { Icon, Motion } from '@udixio/ui-react';
import { type Kind, familyOf } from './KindScene';
import { still } from './look';
import { RIMMED, STEP } from './steps';
import type { DiscPlace } from './useDisc';

type DiscProps = {
  step: number;
  place: DiscPlace;
  /** Changes with each trip: the disc then flies to its place. */
  trip: string;
  day: Date;
  kind: Kind;
};

/** What the disc carries, once it has landed. */
const carried = (here: boolean) =>
  `col-start-1 row-start-1 transition-opacity ${still} ${here ? 'delay-700 duration-300' : 'opacity-0 duration-100'}`;

/** The disc. It carries what it covers in a scene: the day of the month, the icon of a family. */
export function Disc({
  step,
  place: { radius, ...box },
  trip,
  day,
  kind,
}: DiscProps) {
  return (
    <Motion
      aria-hidden="true"
      data-disc
      layout={{
        watch: trip,
        timing:
          step === STEP.springs
            ? 'spring.default.spatial'
            : { duration: 850, easing: 'easing.standard' },
      }}
      style={{ ...box, borderRadius: radius }}
      className={`absolute grid place-items-center bg-(--disc) text-(--on-disc) [container-type:size] ${RIMMED.includes(step) ? 'ring-4 ring-(--rim)' : ''}`}
    >
      <span className={`${carried(step === STEP.date)} text-[40cqw]`}>
        {day.getDate()}
      </span>
      <Icon
        icon={familyOf(kind).icon}
        className={`${carried(step === STEP.kind)} size-[42cqw]`}
      />
    </Motion>
  );
}

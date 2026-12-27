import { type ReactNode, useEffect, useRef } from 'react';
import { DockIcons } from './KindScene';
import { still } from './look';
import { MARKED, STEP, TRIP } from './steps';
import type { DiscPlace } from './useDisc';

/** What is seen in the lens in one step: from when its scene opens, to when the disc leaves. */
function Marks({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div
      className={`absolute inset-0 transition-[opacity,visibility] ${still} ${on ? 'visible delay-450 duration-200' : 'invisible opacity-0 duration-150'}`}
    >
      {children}
    </div>
  );
}

type Day = { date: number; time: number; place: DiscPlace };

/** The numbers of the chosen day and of the one before it, each at its own place in the month. */
function Days({ day, place }: { day: Date; place: DiscPlace }) {
  const chosen = { date: day.getDate(), time: day.getTime(), place };
  const seen = useRef<{ now: Day; before?: Day }>({ now: chosen });
  seen.current =
    seen.current.now.time === chosen.time
      ? { ...seen.current, now: chosen }
      : { now: chosen, before: seen.current.now };
  const { now, before } = seen.current;
  return [now, before].map(
    (mark) =>
      mark && (
        <span
          key={mark.time}
          style={{
            left: mark.place.left,
            top: mark.place.top,
            width: mark.place.width,
            height: mark.place.height,
          }}
          className="absolute grid place-items-center [container-type:size]"
        >
          <span className="text-[40cqw]">{mark.date}</span>
        </span>
      ),
  );
}

type LensProps = {
  step: number;
  /** Whether the reader is close to the dock. */
  dockNear: boolean;
  place: DiscPlace;
  trip: string;
  day: Date;
  dayPlace?: DiscPlace;
};

/**
 * The disc and the marks that it slides under, in the color that reads on it. The marks never move: only the circle that shows them
 * does, so that a mark changes its color exactly where the disc is. One layer draws both: the disc has no lead on its marks, also when
 * the browser is busy.
 */
export function Lens({
  step,
  dockNear,
  place,
  trip,
  day,
  dayPlace,
}: LensProps) {
  // Out of a trip, the disc follows its place at once, and the lens too.
  const landed = useRef(trip);
  const flying = landed.current !== trip;
  useEffect(() => {
    const landing = setTimeout(() => (landed.current = trip), TRIP.duration);
    return () => clearTimeout(landing);
  }, [trip]);

  const radius = Math.min(place.width, place.height) / 2;
  const x = place.left + place.width / 2;
  const y = place.top + place.height / 2;
  return (
    <div
      aria-hidden="true"
      data-lens
      style={{
        clipPath: `circle(${radius}px at ${x}px ${y}px)`,
        transitionDuration: flying ? `${TRIP.duration}ms` : '0ms',
      }}
      className={`pointer-events-none absolute inset-0 z-10 text-(--on-disc) ${MARKED.includes(step) ? 'bg-(--disc)' : ''} transition-[clip-path] ease-(--udx-motion-easing-standard) ${still}`}
    >
      <Marks on={step === STEP.date}>
        {dayPlace && <Days day={day} place={dayPlace} />}
      </Marks>
      <Marks on={step === STEP.kind}>{dockNear && <DockIcons />}</Marks>
    </div>
  );
}

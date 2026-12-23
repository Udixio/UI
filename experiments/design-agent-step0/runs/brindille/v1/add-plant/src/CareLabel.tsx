import { Card, Icon } from '@udixio/ui-react';
import { iWaterDrop } from '@udixio/icons-rounded-400/water_drop';
import {
  type Entry,
  findSchedule,
  lastWateredOptions,
  lightLevels,
  potSizes,
} from './data';

function labelOf(entry: Entry): {
  light: string | null;
  pot: string | null;
  lastWatered: string | null;
} {
  const pot = potSizes.find((p) => p.id === entry.pot);
  return {
    light: lightLevels.find((l) => l.id === entry.light)?.label ?? null,
    pot: pot ? `${pot.label}, ${pot.range}` : null,
    lastWatered:
      lastWateredOptions.find((o) => o.id === entry.lastWatered)?.label ?? null,
  };
}

function Fact({ term, value }: { term: string; value: string | null }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <dt className="text-label-large text-on-tertiary-container">{term}</dt>
      <dd className="text-body-large">
        {value ?? (
          <span className="text-on-tertiary-container opacity-80">Not chosen yet</span>
        )}
      </dd>
    </div>
  );
}

/**
 * The care label: a preview of the plant as it will be saved, written like the
 * tag a friend ties to a cutting.
 */
export function CareLabel({ entry }: { entry: Entry }) {
  const facts = labelOf(entry);
  const schedule = findSchedule(entry);
  const nickname = entry.nickname.trim();
  const place = entry.place.trim();
  const headline = nickname || entry.plant || 'Your plant';

  return (
    <Card
      variant="filled"
      className="bg-tertiary-container text-on-tertiary-container relative"
      aria-labelledby="label-title"
    >
      <span
        aria-hidden="true"
        className="bg-surface border-outline-variant absolute top-4 left-1/2 size-4 -translate-x-1/2 rounded-full border"
      />
      <div className="flex flex-col gap-5 px-6 pt-12 pb-6">
        <p className="text-label-large">Your care label</p>

        <div
          role="img"
          aria-label={
            entry.plant ? `[placeholder] photo of ${entry.plant}` : '[placeholder] photo of your plant'
          }
          className="border-outline bg-surface-container-lowest text-on-surface-variant text-body-medium grid h-32 place-items-center rounded-2xl border border-dashed px-4 text-center lg:h-40"
        >
          <span>
            [placeholder] photo of {entry.plant ? entry.plant.toLowerCase() : 'your plant'}
          </span>
        </div>

        <div>
          <h2 id="label-title" className="text-headline-large leading-none">
            {headline}
          </h2>
          <p className="text-title-medium mt-2">
            {nickname && entry.plant ? entry.plant : null}
            {nickname && entry.plant && place ? ' · ' : null}
            {place || (!nickname && !entry.plant ? 'Where it lives' : null)}
          </p>
        </div>

        <dl className="flex flex-col gap-2">
          <Fact term="Light" value={facts.light} />
          <Fact term="Pot" value={facts.pot} />
          <Fact term="Last watered" value={facts.lastWatered} />
        </dl>

        <div className="border-on-tertiary-container/30 border-t pt-4">
          <p className="text-label-large">First task</p>
          {schedule ? (
            <p className="mt-1 flex items-start gap-2">
              <Icon icon={iWaterDrop} className="mt-1 size-6 shrink-0" />
              <span className="text-headline-small">
                {schedule.task}, {schedule.day}
              </span>
            </p>
          ) : (
            <p className="text-body-large mt-1">
              Brindille works it out as soon as you add the plant.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

import { useState } from 'react';
import { Card, Checkbox, Fab, ThemeProvider } from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import themeConfig from '../theme.config';

type Plant = {
  id: string;
  name: string;
  nickname?: string;
  place: string;
};

type Care = {
  id: string;
  plantId: string;
  /** The instruction in the hand: at most six words. */
  instruction: string;
  /** What the hand line leaves out, in plain text under it. */
  detail?: string;
  /** Plain-text version of the whole instruction, for the quiet lines. */
  summary: string;
  dueDate?: string;
  doneAt?: string;
};

type Upcoming = {
  id: string;
  plantId: string;
  summary: string;
  date: string;
};

const plants: Record<string, Plant> = {
  basil: { id: 'basil', name: 'Basil', place: 'Kitchen windowsill' },
  pothos: {
    id: 'pothos',
    name: 'Pothos',
    nickname: 'Gus',
    place: 'Living-room shelf',
  },
  monstera: {
    id: 'monstera',
    name: 'Monstera',
    place: 'Living room, by the window',
  },
  mint: { id: 'mint', name: 'Mint', place: 'Balcony' },
  snake: {
    id: 'snake',
    name: 'Snake plant',
    nickname: 'Spike',
    place: 'Bedroom',
  },
};

/** The sample day, in the order the list shows it: the late item first, then today's. */
const cares: Care[] = [
  {
    id: 'pothos-water',
    plantId: 'pothos',
    instruction: 'Water, 200 ml',
    summary: 'Water, 200 ml',
    dueDate: 'Monday 13 April',
  },
  {
    id: 'basil-water',
    plantId: 'basil',
    instruction: 'Water, 100 ml',
    summary: 'Water, 100 ml',
  },
  {
    id: 'monstera-turn',
    plantId: 'monstera',
    instruction: 'Turn the pot a quarter turn',
    detail: 'Towards the window.',
    summary: 'Turn the pot a quarter turn towards the window',
  },
  {
    id: 'mint-pinch',
    plantId: 'mint',
    instruction: 'Pinch off the flowering tips',
    summary: 'Pinch off the flowering tips',
    doneAt: '07:40',
  },
];

const upcoming: Upcoming[] = [
  {
    id: 'basil-next',
    plantId: 'basil',
    summary: 'Water, 100 ml',
    date: 'Thursday 16 April',
  },
  {
    id: 'snake-next',
    plantId: 'snake',
    summary: 'Water, 150 ml',
    date: 'Thursday 23 April',
  },
];

const numberWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

const nowAsTime = () =>
  new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

const shortName = (plant: Plant) => plant.nickname ?? plant.name;

function summaryLine(waiting: number) {
  if (waiting === 0) return 'Nothing is waiting for you today.';
  const count = numberWords[waiting].toLowerCase();
  return `You have ${count} ${waiting === 1 ? 'plant that needs' : 'plants that need'} something today.`;
}

function CareLabel({
  care,
  plant,
  onDone,
}: {
  care: Care;
  plant: Plant;
  onDone: () => void;
}) {
  const late = Boolean(care.dueDate);
  const titleId = `${care.id}-title`;
  const doneId = `${care.id}-done`;
  const labelId = `${care.id}-done-label`;

  return (
    <Card
      variant="filled"
      className={
        late
          ? 'flex flex-col gap-1 bg-tertiary-container p-5 text-on-tertiary-container'
          : 'flex flex-col gap-1 bg-surface-container p-5 text-on-surface'
      }
    >
      <p id={titleId} className="text-title-medium">
        {plant.name}
        {plant.nickname ? <> &ldquo;{plant.nickname}&rdquo;</> : null}
      </p>
      <p
        className={
          late
            ? 'text-label-medium text-on-tertiary-container'
            : 'text-label-medium text-on-surface-variant'
        }
      >
        {plant.place}
      </p>
      <p className="mt-3 text-headline-small">{care.instruction}</p>
      {care.detail ? <p className="text-body-large">{care.detail}</p> : null}
      {care.dueDate ? (
        <p className="text-body-medium">Due {care.dueDate}</p>
      ) : null}
      <div className="mt-3 flex items-center gap-2">
        <Checkbox
          id={doneId}
          aria-labelledby={`${titleId} ${labelId}`}
          checked={false}
          onCheckedChange={onDone}
        />
        <label id={labelId} htmlFor={doneId} className="text-body-large">
          Done
        </label>
      </div>
    </Card>
  );
}

function DoneLine({
  care,
  plant,
  onUndo,
}: {
  care: Care;
  plant: Plant;
  onUndo: () => void;
}) {
  const id = `${care.id}-undo`;
  return (
    <li className="flex items-center gap-2 text-body-medium text-on-surface-variant">
      <Checkbox id={id} checked onCheckedChange={onUndo} />
      <label htmlFor={id}>
        {shortName(plant)}, {care.summary.charAt(0).toLowerCase()}
        {care.summary.slice(1)}, {care.doneAt}
      </label>
    </li>
  );
}

export default function App() {
  const [doneTimes, setDoneTimes] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      cares.filter((c) => c.doneAt).map((c) => [c.id, c.doneAt as string]),
    ),
  );

  const markDone = (id: string) =>
    setDoneTimes((current) => ({ ...current, [id]: nowAsTime() }));
  const undo = (id: string) =>
    setDoneTimes((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });

  const waiting = cares.filter((c) => !doneTimes[c.id]);
  const done = cares.filter((c) => doneTimes[c.id]);
  const waitingPlants = new Set(waiting.map((c) => c.plantId)).size;

  return (
    <div className="dynamic min-h-dvh">
      <ThemeProvider config={themeConfig} />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 pt-10 pb-32 md:pt-16">
        <header className="flex flex-col gap-3">
          <h1 className="text-headline-medium">Tuesday 14 April</h1>
          <p className="text-body-large" aria-live="polite">
            {summaryLine(waitingPlants)}
          </p>
        </header>

        {waiting.length > 0 ? (
          <ul className="flex flex-col gap-8">
            {waiting.map((care) => (
              <li key={care.id}>
                <CareLabel
                  care={care}
                  plant={plants[care.plantId]}
                  onDone={() => markDone(care.id)}
                />
              </li>
            ))}
          </ul>
        ) : null}

        {done.length > 0 ? (
          <section aria-labelledby="done-today" className="flex flex-col gap-3">
            <h2 id="done-today" className="text-title-large">
              Done today
            </h2>
            <ul className="flex flex-col gap-1">
              {done.map((care) => (
                <DoneLine
                  key={care.id}
                  care={{ ...care, doneAt: doneTimes[care.id] }}
                  plant={plants[care.plantId]}
                  onUndo={() => undo(care.id)}
                />
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="coming-up" className="flex flex-col gap-3">
          <h2 id="coming-up" className="text-title-large">
            Coming up
          </h2>
          <ul className="flex flex-col gap-2">
            {upcoming.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap gap-x-2 text-body-medium"
              >
                <span className="font-medium">
                  {shortName(plants[item.plantId])}
                </span>
                <span aria-hidden="true">&middot;</span>
                <span>{item.summary}</span>
                <span aria-hidden="true">&middot;</span>
                <span className="text-on-surface-variant">{item.date}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div className="fixed end-6 bottom-6">
        <Fab
          label="Add a plant"
          icon={iAdd}
          variant="primaryContainer"
          extended
        />
      </div>
    </div>
  );
}

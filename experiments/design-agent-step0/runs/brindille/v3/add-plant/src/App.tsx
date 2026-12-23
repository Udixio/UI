import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { iArrowBack } from '@udixio/icons-rounded-400/arrow_back';
import { Button, Card, Chip, TextField, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

type Option<T extends string> = { value: T; label: string };

const CATALOGUE: Option<string>[] = [
  { value: 'basil', label: 'Basil' },
  { value: 'mint', label: 'Mint' },
  { value: 'rosemary', label: 'Rosemary' },
  { value: 'pothos', label: 'Pothos' },
  { value: 'monstera', label: 'Monstera' },
  { value: 'snake-plant', label: 'Snake plant' },
  { value: 'spider-plant', label: 'Spider plant' },
  { value: 'peace-lily', label: 'Peace lily' },
  { value: 'aloe-vera', label: 'Aloe vera' },
  { value: 'boston-fern', label: 'Boston fern' },
];

type Light = 'bright' | 'medium' | 'low';
type PotSize = 'small' | 'medium' | 'large';
type LastWatered = 'today' | 'few-days' | 'unknown';

const LIGHT_OPTIONS: Option<Light>[] = [
  { value: 'bright', label: 'Bright' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const POT_OPTIONS: Option<PotSize>[] = [
  { value: 'small', label: 'Small, up to 12 cm' },
  { value: 'medium', label: 'Medium, 13 to 20 cm' },
  { value: 'large', label: 'Large, over 20 cm' },
];

const WATERED_OPTIONS: Option<LastWatered>[] = [
  { value: 'today', label: 'Today' },
  { value: 'few-days', label: 'A few days ago' },
  { value: 'unknown', label: 'Not known' },
];

type Entry = {
  plant: string;
  nickname: string;
  place: string;
  light: Light;
  pot: PotSize;
  watered: LastWatered;
};

type FirstCare = { instruction: string; date: string };

/**
 * The brief gives one worked example of what Brindille schedules. It is the only
 * scheduling data this screen may show; any other entry gets a placeholder.
 */
const SAMPLE_ENTRY: Omit<Entry, 'nickname' | 'place'> = {
  plant: 'peace-lily',
  light: 'low',
  pot: 'medium',
  watered: 'few-days',
};
const SAMPLE_FIRST_CARE: FirstCare = {
  instruction: 'Water, 250 ml',
  date: 'Wednesday 15 April',
};
const PLACEHOLDER_FIRST_CARE: FirstCare = {
  instruction: '[placeholder] first care',
  date: '[placeholder] date',
};

const PLANT_ERROR =
  'Pick a plant from the list so Brindille knows how to care for it.';

function firstCareFor(entry: Entry): FirstCare {
  const isSample =
    entry.plant === SAMPLE_ENTRY.plant &&
    entry.light === SAMPLE_ENTRY.light &&
    entry.pot === SAMPLE_ENTRY.pot &&
    entry.watered === SAMPLE_ENTRY.watered;
  return isSample ? SAMPLE_FIRST_CARE : PLACEHOLDER_FIRST_CARE;
}

function plantName(value: string): string {
  return CATALOGUE.find((option) => option.value === value)?.label ?? '';
}

function Question({
  title,
  children,
  grouped = false,
}: {
  title: string;
  children: ReactNode;
  grouped?: boolean;
}) {
  const titleId = useId();
  return (
    <div
      className="flex flex-col gap-3"
      role={grouped ? 'group' : undefined}
      aria-labelledby={grouped ? titleId : undefined}
    >
      <h2 id={titleId} className="text-title-medium text-on-surface">
        {title}
      </h2>
      {children}
    </div>
  );
}

function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={option.value === value}
          onSelectedChange={(selected) => {
            if (selected) onChange(option.value);
          }}
        />
      ))}
    </div>
  );
}

function CareLabel({ entry }: { entry: Entry }) {
  const name = plantName(entry.plant);
  const firstName = entry.nickname || name;
  const { instruction, date } = firstCareFor(entry);
  return (
    <div role="status" className="flex w-full flex-col gap-4">
      <p className="text-body-large text-on-surface">{firstName} is added.</p>
      <Card variant="filled" className="flex flex-col gap-3 p-5">
        <p className="text-body-large text-on-surface-variant">
          {entry.nickname ? entry.nickname + ', ' + name : name}
          {entry.place ? ' · ' + entry.place : ''}
        </p>
        <p className="text-headline-small text-on-surface">{instruction}</p>
        <p className="text-body-large text-on-surface">{date}</p>
      </Card>
    </div>
  );
}

export default function App() {
  const [plant, setPlant] = useState('');
  const [nickname, setNickname] = useState('');
  const [place, setPlace] = useState('');
  const [light, setLight] = useState<Light>('medium');
  const [pot, setPot] = useState<PotSize>('medium');
  const [watered, setWatered] = useState<LastWatered>('unknown');
  const [plantError, setPlantError] = useState<string | undefined>();
  const [added, setAdded] = useState<Entry | null>(null);

  const addLabel =
    'Add' + (plant ? ' ' + (nickname.trim() || plantName(plant)) : '');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!plant) {
      setPlantError(PLANT_ERROR);
      setAdded(null);
      return;
    }
    setPlantError(undefined);
    setAdded({
      plant,
      nickname: nickname.trim(),
      place: place.trim(),
      light,
      pot,
      watered,
    });
  };

  return (
    <div className="dynamic min-h-screen bg-surface text-on-surface">
      <ThemeProvider config={themeConfig} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-6 py-6 md:py-12">
        <div className="self-start">
          <Button
            variant="text"
            edgeAligned
            label="Back to today"
            icon={iArrowBack}
            onClick={() => {}}
          />
        </div>

        <h1 className="text-headline-medium text-on-surface">Add a plant</h1>

        <form className="flex flex-col gap-8" onSubmit={handleSubmit} noValidate>
          <Question title="Which plant is it?">
            <TextField
              label="Plant"
              name="plant"
              type="select"
              variant="outlined"
              options={CATALOGUE}
              value={plant}
              onChange={(value) => {
                setPlant(value);
                if (value) setPlantError(undefined);
              }}
              errorText={plantError}
            />
          </Question>

          <Question title="Does it have a nickname?">
            <TextField
              label="Nickname"
              name="nickname"
              variant="outlined"
              supportingText="Optional"
              value={nickname}
              onChange={setNickname}
            />
          </Question>

          <Question title="Where does it live?">
            <TextField
              label="Where it lives"
              name="place"
              variant="outlined"
              value={place}
              onChange={setPlace}
            />
          </Question>

          <Question title="How much light does it get?" grouped>
            <ChoiceChips options={LIGHT_OPTIONS} value={light} onChange={setLight} />
          </Question>

          <Question title="How big is the pot?" grouped>
            <ChoiceChips options={POT_OPTIONS} value={pot} onChange={setPot} />
          </Question>

          <Question title="When did you last water it?" grouped>
            <ChoiceChips
              options={WATERED_OPTIONS}
              value={watered}
              onChange={setWatered}
            />
          </Question>

          <div className="flex flex-col items-start gap-8">
            <Button type="submit" variant="filled" label={addLabel} />
            {added ? <CareLabel entry={added} /> : null}
          </div>
        </form>
      </main>
    </div>
  );
}

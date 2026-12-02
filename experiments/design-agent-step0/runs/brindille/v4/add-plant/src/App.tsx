import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { iArrowBack } from '@udixio/icons-rounded-400/arrow_back';
import { Button, Card, Chip, TextField, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

type Choice<T extends string> = { value: T; label: string };

type Light = 'bright' | 'medium' | 'low';
type PotSize = 'small' | 'medium' | 'large';
type LastWatered = 'today' | 'few-days' | 'unknown';

/** The catalogue sample given by the brief. */
const PLANTS = [
  'Basil',
  'Mint',
  'Rosemary',
  'Pothos',
  'Monstera',
  'Snake plant',
  'Spider plant',
  'Peace lily',
  'Aloe vera',
  'Boston fern',
].map((name) => ({ value: name, label: name }));

const LIGHT_CHOICES: Choice<Light>[] = [
  { value: 'bright', label: 'Bright' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const POT_CHOICES: Choice<PotSize>[] = [
  { value: 'small', label: 'Small, up to 12 cm' },
  { value: 'medium', label: 'Medium, 13 to 20 cm' },
  { value: 'large', label: 'Large, over 20 cm' },
];

const WATERED_CHOICES: Choice<LastWatered>[] = [
  { value: 'today', label: 'Today' },
  { value: 'few-days', label: 'A few days ago' },
  { value: 'unknown', label: 'Not known' },
];

const PLANT_ERROR =
  'Pick a plant from the list so Brindille knows how to care for it.';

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
 * The brief gives the first care for one entry only: a Peace lily in low
 * light, in a medium pot, last watered a few days ago. Any other entry has no
 * schedule in the brief, so its care label shows a placeholder.
 */
function firstCareFor(entry: Entry): FirstCare | null {
  const isSampleEntry =
    entry.plant === 'Peace lily' &&
    entry.light === 'low' &&
    entry.pot === 'medium' &&
    entry.watered === 'few-days';
  return isSampleEntry
    ? { instruction: 'Water, 250 ml', date: 'Wednesday 15 April' }
    : null;
}

function Question({ children }: { children: ReactNode }) {
  return <p className="text-title-medium text-on-surface">{children}</p>;
}

function Block({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>;
}

function ChoiceBlock<T extends string>({
  question,
  choices,
  value,
  onChange,
}: {
  question: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="text-title-medium text-on-surface">{question}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <Chip
            key={choice.value}
            label={choice.label}
            selected={value === choice.value}
            onSelectedChange={(selected) => {
              if (selected) onChange(choice.value);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function CareLabel({ entry }: { entry: Entry }) {
  const firstCare = firstCareFor(entry);
  const name = entry.nickname.trim();
  const shownName = name || entry.plant;
  const place = entry.place.trim();

  return (
    <section
      className="flex flex-col gap-4"
      aria-labelledby="added-plant-title"
    >
      <p id="added-plant-title" className="text-body-large text-on-surface">
        {shownName} is added.
      </p>
      <Card variant="filled" className="flex flex-col gap-2 p-6">
        <p className="text-title-medium text-on-surface">
          {name ? `${entry.plant} “${name}”` : entry.plant}
        </p>
        {place ? (
          <p className="text-label-medium text-on-surface-variant">{place}</p>
        ) : null}
        <p className="text-headline-small mt-2 text-on-surface">
          {firstCare ? firstCare.instruction : '[placeholder] first care'}
        </p>
        <p className="text-body-medium text-on-surface-variant">
          {firstCare ? firstCare.date : '[placeholder] date'}
        </p>
      </Card>
    </section>
  );
}

export default function App() {
  const [plant, setPlant] = useState('');
  const [nickname, setNickname] = useState('');
  const [place, setPlace] = useState('');
  const [light, setLight] = useState<Light>('low');
  const [pot, setPot] = useState<PotSize>('medium');
  const [watered, setWatered] = useState<LastWatered>('few-days');
  const [plantError, setPlantError] = useState<string | undefined>();
  const [added, setAdded] = useState<Entry | null>(null);
  const careLabelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (added) careLabelRef.current?.focus();
  }, [added]);

  const addLabel = `Add${nickname.trim() || plant ? ` ${nickname.trim() || plant}` : ''}`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!plant) {
      setPlantError(PLANT_ERROR);
      setAdded(null);
      return;
    }
    setPlantError(undefined);
    setAdded({ plant, nickname, place, light, pot, watered });
  };

  return (
    <div className="dynamic min-h-dvh">
      <ThemeProvider config={themeConfig} />
      <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-6 py-6">
        <Button
          variant="text"
          label="Back to today"
          icon={iArrowBack}
          edgeAligned
          className="self-start"
        />

        <h1 className="text-headline-medium text-on-surface">Add a plant</h1>

        <form className="flex flex-col gap-8" onSubmit={submit} noValidate>
          <Block>
            <Question>Which plant is it?</Question>
            <TextField
              label="Plant"
              name="plant"
              type="select"
              variant="outlined"
              options={PLANTS}
              value={plant}
              onChange={(value) => {
                setPlant(value);
                if (value) setPlantError(undefined);
              }}
              errorText={plantError}
            />
          </Block>

          <Block>
            <Question>Does it have a nickname?</Question>
            <TextField
              label="Nickname"
              name="nickname"
              variant="outlined"
              supportingText="optional"
              value={nickname}
              onChange={setNickname}
            />
          </Block>

          <Block>
            <Question>Where does it live?</Question>
            <TextField
              label="Where it lives"
              name="place"
              variant="outlined"
              placeholder="Kitchen windowsill"
              value={place}
              onChange={setPlace}
            />
          </Block>

          <ChoiceBlock
            question="How much light does it get there?"
            choices={LIGHT_CHOICES}
            value={light}
            onChange={setLight}
          />

          <ChoiceBlock
            question="How big is its pot?"
            choices={POT_CHOICES}
            value={pot}
            onChange={setPot}
          />

          <ChoiceBlock
            question="When was it last watered?"
            choices={WATERED_CHOICES}
            value={watered}
            onChange={setWatered}
          />

          <Button
            type="submit"
            variant="filled"
            label={addLabel}
            className="w-full sm:w-auto sm:self-start"
          />
        </form>

        <div
          ref={careLabelRef}
          tabIndex={-1}
          className="outline-none"
          aria-live="polite"
        >
          {added ? <CareLabel entry={added} /> : null}
        </div>
      </main>
    </div>
  );
}

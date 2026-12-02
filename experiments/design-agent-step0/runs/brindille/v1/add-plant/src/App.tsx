import { useState } from 'react';
import { Button, TextField, ThemeProvider } from '@udixio/ui-react';
import { iArrowBack } from '@udixio/icons-rounded-400/arrow_back';
import { iWbSunny } from '@udixio/icons-rounded-400/wb_sunny';
import { iPartlyCloudyDay } from '@udixio/icons-rounded-400/partly_cloudy_day';
import { iCloud } from '@udixio/icons-rounded-400/cloud';
import themeConfig from '../theme.config';
import { CareLabel } from './CareLabel';
import { ChoiceChips } from './ChoiceChips';
import { Step } from './Step';
import {
  type Entry,
  type LastWateredId,
  type LightId,
  type PlantName,
  type PotId,
  isReady,
  lastWateredOptions,
  lightLevels,
  plants,
  potSizes,
  sampleEntry,
} from './data';

const lightChoices = lightLevels.map((level) => ({
  ...level,
  icon: { bright: iWbSunny, medium: iPartlyCloudyDay, low: iCloud }[level.id],
}));
const plantChoices = plants.map((name) => ({ id: name, label: name }));
const potChoices = potSizes.map(({ id, label, range }) => ({
  id,
  label: `${label}, ${range}`,
}));
const lastWateredChoices = lastWateredOptions.map(({ id, label }) => ({ id, label }));

export default function App() {
  const [entry, setEntry] = useState<Entry>(sampleEntry);
  const update = <K extends keyof Entry>(key: K, value: Entry[K]) =>
    setEntry((current) => ({ ...current, [key]: value }));

  return (
    <div className="dynamic bg-surface text-on-surface min-h-screen">
      <ThemeProvider config={themeConfig} />
      <main className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-8 lg:px-12 lg:pt-8 lg:pb-24">
        <header className="flex flex-col items-start gap-2">
          <Button label="Today" variant="text" icon={iArrowBack} edgeAligned />
          <h1 className="text-display-small lg:text-display-medium">Add a plant</h1>
          <p className="text-body-large text-on-surface-variant max-w-prose">
            Tell Brindille a little about it, six quick questions, and it takes
            care of the rest.
          </p>
        </header>

        <form
          className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-16"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="flex flex-col gap-10 lg:max-w-xl">
            <Step
              number={1}
              id="step-plant"
              title="Which plant is it?"
              hint="Tap the one that looks like yours."
            >
              <ChoiceChips<PlantName>
                labelledBy="step-plant"
                choices={plantChoices}
                value={entry.plant}
                onChange={(value) => update('plant', value)}
              />
            </Step>

            <Step
              number={2}
              id="step-nickname"
              title="Does it have a nickname?"
              hint="Optional. It makes the plant feel like yours."
            >
              <TextField
                label="Nickname"
                name="nickname"
                className="w-full"
                value={entry.nickname}
                onChange={(value) => update('nickname', value)}
                autoComplete="off"
              />
            </Step>

            <Step
              number={3}
              id="step-place"
              title="Where does it live?"
              hint="A few words are enough."
            >
              <TextField
                label="Where it lives"
                name="place"
                className="w-full"
                supportingText="For example, Kitchen windowsill"
                value={entry.place}
                onChange={(value) => update('place', value)}
                autoComplete="off"
              />
            </Step>

            <Step
              number={4}
              id="step-light"
              title="How much light does it get there?"
              hint="Pick the closest one."
            >
              <ChoiceChips<LightId>
                labelledBy="step-light"
                choices={lightChoices}
                value={entry.light}
                onChange={(value) => update('light', value)}
              />
            </Step>

            <Step
              number={5}
              id="step-pot"
              title="How big is its pot?"
              hint="Pick the closest one."
            >
              <ChoiceChips<PotId>
                labelledBy="step-pot"
                choices={potChoices}
                value={entry.pot}
                onChange={(value) => update('pot', value)}
              />
            </Step>

            <Step
              number={6}
              id="step-watered"
              title="When did you last water it?"
              hint="A rough idea is fine."
            >
              <ChoiceChips<LastWateredId>
                labelledBy="step-watered"
                choices={lastWateredChoices}
                value={entry.lastWatered}
                onChange={(value) => update('lastWatered', value)}
              />
            </Step>
          </div>

          <aside
            aria-label="Care label preview"
            className="flex flex-col gap-6 lg:sticky lg:top-8"
          >
            <CareLabel entry={entry} />
            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                label="Add this plant"
                size="large"
                variant="filled"
                disabled={!isReady(entry)}
                className="w-full"
              />
              {!isReady(entry) && (
                <p className="text-body-medium text-on-surface-variant">
                  Choose a plant first, and you are ready.
                </p>
              )}
            </div>
          </aside>
        </form>
      </main>
    </div>
  );
}

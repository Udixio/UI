import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button, TextField } from '@udixio/ui-react';
import { iArrowBack } from '@udixio/icons-rounded-400/arrow_back';
import { CareLabel } from './CareLabel';
import { ChoiceChips } from './ChoiceChips';
import {
  careFor,
  catalogue,
  lightChoices,
  plantLabel,
  potChoices,
  wateredChoices,
} from './data';
import type { Entry, LastWatered, Light, PlantId, PotSize } from './data';

const missingPlantError =
  'Pick a plant from the list so Brindille knows how to care for it.';

export function AddPlantScreen() {
  const [plant, setPlant] = useState<PlantId | ''>('');
  const [nickname, setNickname] = useState('');
  const [place, setPlace] = useState('');
  const [light, setLight] = useState<Light>('medium');
  const [pot, setPot] = useState<PotSize>('medium');
  const [watered, setWatered] = useState<LastWatered>('unknown');
  const [plantError, setPlantError] = useState('');
  const [added, setAdded] = useState<Entry | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (added) resultRef.current?.scrollIntoView({ block: 'nearest' });
  }, [added]);

  const addLabel = plant
    ? `Add ${nickname.trim() || plantLabel(plant)}`
    : 'Add';

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!plant) {
      setPlantError(missingPlantError);
      setAdded(null);
      return;
    }
    setAdded({
      plant,
      nickname: nickname.trim(),
      place: place.trim(),
      light,
      pot,
      watered,
    });
  }

  const care = added ? careFor(added) : null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-8">
      <div className="flex flex-col gap-4">
        <div>
          <Button
            variant="text"
            label="Back to today"
            icon={iArrowBack}
            edgeAligned
          />
        </div>
        <h1 className="text-headline-medium">Add a plant</h1>
      </div>

      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-8"
        aria-label="Add a plant"
      >
        <div className="flex flex-col gap-3">
          <p className="text-title-medium">Which plant is it?</p>
          <TextField
            variant="outlined"
            type="select"
            label="Plant"
            name="plant"
            options={[...catalogue]}
            value={plant}
            errorText={plantError || undefined}
            onChange={(value) => {
              setPlant(value as PlantId);
              setPlantError('');
            }}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-title-medium">Does it have a nickname?</p>
          <TextField
            variant="outlined"
            label="Nickname"
            name="nickname"
            supportingText="Optional"
            value={nickname}
            onChange={setNickname}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-title-medium">Where does it live?</p>
          <TextField
            variant="outlined"
            label="Where it lives"
            name="place"
            placeholder="Kitchen windowsill"
            value={place}
            onChange={setPlace}
          />
        </div>

        <ChoiceChips
          question="How much light does it get there?"
          choices={lightChoices}
          value={light}
          onChange={setLight}
        />

        <ChoiceChips
          question="How big is the pot?"
          choices={potChoices}
          value={pot}
          onChange={setPot}
        />

        <ChoiceChips
          question="When did you last water it?"
          choices={wateredChoices}
          value={watered}
          onChange={setWatered}
        />

        <div>
          <Button type="submit" variant="filled" size="large" label={addLabel} />
        </div>
      </form>

      <div ref={resultRef} role="status" aria-live="polite">
        {added && care ? (
          <CareLabel
            plant={
              added.nickname
                ? `${plantLabel(added.plant)} “${added.nickname}”`
                : plantLabel(added.plant)
            }
            place={added.place}
            instruction={care.instruction}
            date={care.date}
          />
        ) : null}
      </div>
    </main>
  );
}

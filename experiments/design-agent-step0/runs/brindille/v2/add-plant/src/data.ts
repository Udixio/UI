export type Choice<T extends string> = { value: T; label: string };

export type Light = 'bright' | 'medium' | 'low';
export type PotSize = 'small' | 'medium' | 'large';
export type LastWatered = 'today' | 'few-days' | 'unknown';

/** The catalogue sample given in the brief. Value and label are the same string. */
export const catalogue = [
  { value: 'Basil', label: 'Basil' },
  { value: 'Mint', label: 'Mint' },
  { value: 'Rosemary', label: 'Rosemary' },
  { value: 'Pothos', label: 'Pothos' },
  { value: 'Monstera', label: 'Monstera' },
  { value: 'Snake plant', label: 'Snake plant' },
  { value: 'Spider plant', label: 'Spider plant' },
  { value: 'Peace lily', label: 'Peace lily' },
  { value: 'Aloe vera', label: 'Aloe vera' },
  { value: 'Boston fern', label: 'Boston fern' },
] as const satisfies readonly Choice<string>[];

export type PlantId = (typeof catalogue)[number]['value'];

export const lightChoices: readonly Choice<Light>[] = [
  { value: 'bright', label: 'Bright' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const potChoices: readonly Choice<PotSize>[] = [
  { value: 'small', label: 'Small, up to 12 cm' },
  { value: 'medium', label: 'Medium, 13 to 20 cm' },
  { value: 'large', label: 'Large, over 20 cm' },
];

export const wateredChoices: readonly Choice<LastWatered>[] = [
  { value: 'today', label: 'Today' },
  { value: 'few-days', label: 'A few days ago' },
  { value: 'unknown', label: 'Not sure' },
];

export type Entry = {
  plant: PlantId;
  nickname: string;
  place: string;
  light: Light;
  pot: PotSize;
  watered: LastWatered;
};

export type Care = { instruction: string; date: string };

/**
 * The brief gives the care Brindille schedules for one sample entry only.
 * Any other entry has no data to show, so it gets visible placeholders.
 */
const sampleEntry = {
  plant: 'Peace lily',
  light: 'low',
  pot: 'medium',
  watered: 'few-days',
} as const satisfies Partial<Entry>;

const sampleCare: Care = {
  instruction: 'Water, 250 ml',
  date: 'Wednesday 15 April',
};

const placeholderCare: Care = {
  instruction: '[placeholder] first care',
  date: '[placeholder] date',
};

export function careFor(entry: Entry): Care {
  const isSample =
    entry.plant === sampleEntry.plant &&
    entry.light === sampleEntry.light &&
    entry.pot === sampleEntry.pot &&
    entry.watered === sampleEntry.watered;
  return isSample ? sampleCare : placeholderCare;
}

export function plantLabel(id: PlantId | ''): string {
  return catalogue.find((plant) => plant.value === id)?.label ?? '';
}

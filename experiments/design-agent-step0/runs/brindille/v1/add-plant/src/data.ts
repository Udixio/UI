// The brief's sample data for the add-plant screen. Nothing here is invented.

export const plants = [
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
] as const;
export type PlantName = (typeof plants)[number];

export const lightLevels = [
  { id: 'bright', label: 'Bright' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
] as const;
export type LightId = (typeof lightLevels)[number]['id'];

export const potSizes = [
  { id: 'small', label: 'Small', range: 'up to 12 cm' },
  { id: 'medium', label: 'Medium', range: '13 to 20 cm' },
  { id: 'large', label: 'Large', range: 'over 20 cm' },
] as const;
export type PotId = (typeof potSizes)[number]['id'];

export const lastWateredOptions = [
  { id: 'today', label: 'Today' },
  { id: 'few-days', label: 'A few days ago' },
  { id: 'unknown', label: "I don't know" },
] as const;
export type LastWateredId = (typeof lastWateredOptions)[number]['id'];

export interface Entry {
  plant: PlantName | null;
  nickname: string;
  place: string;
  light: LightId | null;
  pot: PotId | null;
  lastWatered: LastWateredId | null;
}

// The brief's sample entry: the form opens on it.
export const sampleEntry: Entry = {
  plant: 'Peace lily',
  nickname: 'Lily',
  place: 'Bathroom shelf',
  light: 'low',
  pot: 'medium',
  lastWatered: 'few-days',
};

export interface Schedule {
  when: Pick<Entry, 'plant' | 'light' | 'pot' | 'lastWatered'>;
  task: string;
  day: string;
}

// The only schedule the brief gives: what Brindille plans for the sample entry.
export const knownSchedules: Schedule[] = [
  {
    when: {
      plant: 'Peace lily',
      light: 'low',
      pot: 'medium',
      lastWatered: 'few-days',
    },
    task: 'Water, 250 ml',
    day: 'Wednesday 15 April',
  },
];

export function findSchedule(entry: Entry): Schedule | undefined {
  return knownSchedules.find(
    ({ when }) =>
      when.plant === entry.plant &&
      when.light === entry.light &&
      when.pot === entry.pot &&
      when.lastWatered === entry.lastWatered,
  );
}

export function isReady(entry: Entry): boolean {
  return entry.plant !== null;
}

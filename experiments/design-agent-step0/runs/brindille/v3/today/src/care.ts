export type CareState = 'late' | 'today' | 'upcoming';

export type Care = {
  id: string;
  plant: string;
  nickname?: string;
  place: string;
  /** The instruction as a full sentence, used in the quiet lines. */
  summary: string;
  /** The part of the instruction set in the hand on a care label (6 words at most). */
  handLine: string;
  /** What is left of the instruction, set under the hand line in body text. */
  handNote?: string;
  state: CareState;
  /** Shown as a quiet note under the instruction. */
  dueNote?: string;
  /** Day of an upcoming item. */
  dateLabel?: string;
  /** Time the item was marked done, 24 hours. */
  doneAt?: string;
};

export const TODAY_LABEL = 'Tuesday 14 April';

/** The brief's sample data, in the brief's order. */
export const CARES: Care[] = [
  {
    id: 'pothos-water',
    plant: 'Pothos',
    nickname: 'Gus',
    place: 'Living-room shelf',
    summary: 'Water, 200 ml',
    handLine: 'Water, 200 ml',
    state: 'late',
    dueNote: 'Due Monday 13 April',
  },
  {
    id: 'basil-water-today',
    plant: 'Basil',
    place: 'Kitchen windowsill',
    summary: 'Water, 100 ml',
    handLine: 'Water, 100 ml',
    state: 'today',
  },
  {
    id: 'monstera-turn',
    plant: 'Monstera',
    place: 'Living room, by the window',
    summary: 'Turn the pot a quarter turn towards the window',
    handLine: 'Turn the pot a quarter turn',
    handNote: 'Towards the window.',
    state: 'today',
  },
  {
    id: 'mint-pinch',
    plant: 'Mint',
    place: 'Balcony',
    summary: 'Pinch off the flowering tips',
    handLine: 'Pinch off the flowering tips',
    state: 'today',
    doneAt: '07:40',
  },
  {
    id: 'basil-water-thursday',
    plant: 'Basil',
    place: 'Kitchen windowsill',
    summary: 'Water, 100 ml',
    handLine: 'Water, 100 ml',
    state: 'upcoming',
    dateLabel: 'Thursday 16 April',
  },
  {
    id: 'spike-water',
    plant: 'Snake plant',
    nickname: 'Spike',
    place: 'Bedroom',
    summary: 'Water, 150 ml',
    handLine: 'Water, 150 ml',
    state: 'upcoming',
    dateLabel: 'Thursday 23 April',
  },
];

/** The name the owner uses for the plant: the nickname when it has one. */
export const firstName = (care: Care) => care.nickname ?? care.plant;

/** "Pothos “Gus”" or "Basil". */
export const fullName = (care: Care) =>
  care.nickname ? `${care.plant} “${care.nickname}”` : care.plant;

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

export const countInWords = (count: number) => COUNT_WORDS[count] ?? String(count);

export const joinNames = (names: string[]) =>
  names.length < 2
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "07:40" for a date, 24 hours. */
export const formatClock = (date: Date) => clock.format(date);

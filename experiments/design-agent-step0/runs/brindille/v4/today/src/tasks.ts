export type Task = {
  id: string;
  plant: string;
  nickname?: string;
  place: string;
  instruction: string;
  /** Set only when the task is late: the date it was due. */
  dueNote?: string;
  /** Set only when the task is upcoming. */
  date?: string;
  /** Set only when the task was already done today. */
  doneAt?: string;
};

/** Care due now (late first, then today), in the brief's order. */
export const careNow: Task[] = [
  {
    id: 'pothos-water',
    plant: 'Pothos',
    nickname: 'Gus',
    place: 'Living-room shelf',
    instruction: 'Water, 200 ml',
    dueNote: 'Due Monday 13 April',
  },
  {
    id: 'basil-water',
    plant: 'Basil',
    place: 'Kitchen windowsill',
    instruction: 'Water, 100 ml',
  },
  {
    id: 'monstera-turn',
    plant: 'Monstera',
    place: 'Living room, by the window',
    instruction: 'Turn the pot a quarter turn towards the window',
  },
];

export const doneToday: Task[] = [
  {
    id: 'mint-pinch',
    plant: 'Mint',
    place: 'Balcony',
    instruction: 'Pinch off the flowering tips',
    doneAt: '07:40',
  },
];

export const comingUp: Task[] = [
  {
    id: 'basil-water-next',
    plant: 'Basil',
    place: 'Kitchen windowsill',
    instruction: 'Water, 100 ml',
    date: 'Thursday 16 April',
  },
  {
    id: 'snake-water',
    plant: 'Snake plant',
    nickname: 'Spike',
    place: 'Bedroom',
    instruction: 'Water, 150 ml',
    date: 'Thursday 23 April',
  },
];

export const todayLabel = 'Tuesday 14 April';

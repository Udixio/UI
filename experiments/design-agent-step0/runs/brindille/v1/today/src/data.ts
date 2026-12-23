import type { Icon } from '@udixio/ui-react';
import { iAutorenew } from '@udixio/icons-rounded-400/autorenew';
import { iContentCut } from '@udixio/icons-rounded-400/content_cut';
import { iWaterDrop } from '@udixio/icons-rounded-400/water_drop';

/** The brief's sample day: every figure below comes from the brief. */
export const SAMPLE_DAY = 'Tuesday 14 April';

export interface Plant {
  id: string;
  name: string;
  nickname?: string;
  where: string;
}

export type TaskKind = 'water' | 'turn' | 'pinch';

export type TaskWhen = 'late' | 'today' | 'later';

export interface Task {
  id: string;
  plantId: string;
  kind: TaskKind;
  text: string;
  when: TaskWhen;
  /** For a task that is not due today: the day it is due. */
  dayLabel?: string;
  /** When the task was done: the clock time, or a phrase for a task done in this session. */
  doneAt?: string;
}

export const plants: Plant[] = [
  { id: 'basil', name: 'Basil', where: 'Kitchen windowsill' },
  { id: 'pothos', name: 'Pothos', nickname: 'Gus', where: 'Living-room shelf' },
  { id: 'monstera', name: 'Monstera', where: 'Living room, by the window' },
  { id: 'mint', name: 'Mint', where: 'Balcony' },
  { id: 'snake', name: 'Snake plant', nickname: 'Spike', where: 'Bedroom' },
];

export const initialTasks: Task[] = [
  {
    id: 'pothos-water',
    plantId: 'pothos',
    kind: 'water',
    text: 'Water, 200 ml',
    when: 'late',
    dayLabel: 'Monday 13 April',
  },
  {
    id: 'basil-water-today',
    plantId: 'basil',
    kind: 'water',
    text: 'Water, 100 ml',
    when: 'today',
  },
  {
    id: 'monstera-turn',
    plantId: 'monstera',
    kind: 'turn',
    text: 'Turn the pot a quarter turn towards the window',
    when: 'today',
  },
  {
    id: 'mint-pinch',
    plantId: 'mint',
    kind: 'pinch',
    text: 'Pinch off the flowering tips',
    when: 'today',
    doneAt: '07:40',
  },
  {
    id: 'basil-water-thursday',
    plantId: 'basil',
    kind: 'water',
    text: 'Water, 100 ml',
    when: 'later',
    dayLabel: 'Thursday 16 April',
  },
  {
    id: 'snake-water',
    plantId: 'snake',
    kind: 'water',
    text: 'Water, 150 ml',
    when: 'later',
    dayLabel: 'Thursday 23 April',
  },
];

export const taskIcons: Record<TaskKind, Icon> = {
  water: iWaterDrop,
  turn: iAutorenew,
  pinch: iContentCut,
};

export const plantById = (id: string): Plant => {
  const plant = plants.find((candidate) => candidate.id === id);
  if (!plant) throw new Error(`Unknown plant: ${id}`);
  return plant;
};

/** "Pothos “Gus”", or "Basil" when the plant has no nickname. */
export const plantLabel = (plant: Plant): string =>
  plant.nickname ? `${plant.name} “${plant.nickname}”` : plant.name;

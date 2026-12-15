// Riders of the sample day, with the state and the bike the brief gives.

export type RiderId = 'anouk' | 'bram' | 'ines' | 'kofi' | 'lena' | 'tomas';
export type Assignment = RiderId | 'unassigned';

export type Rider = {
  id: RiderId;
  name: string;
  bike: 'standard' | 'cargo';
  openJobs: number;
  /** Why the rider cannot take a job today, or null. */
  unavailable: string | null;
};

export const RIDERS: Rider[] = [
  { id: 'anouk', name: 'Anouk', bike: 'standard', openJobs: 2, unavailable: null },
  { id: 'bram', name: 'Bram', bike: 'cargo', openJobs: 1, unavailable: null },
  { id: 'ines', name: 'Ines', bike: 'standard', openJobs: 0, unavailable: null },
  { id: 'kofi', name: 'Kofi', bike: 'standard', openJobs: 3, unavailable: null },
  { id: 'lena', name: 'Lena', bike: 'standard', openJobs: 0, unavailable: 'on break until 11:00' },
  { id: 'tomas', name: 'Tomas', bike: 'cargo', openJobs: 0, unavailable: 'off today' },
];

export function canTake(rider: Rider, cargo: boolean): boolean {
  return rider.unavailable === null && (!cargo || rider.bike === 'cargo');
}

export function riderName(assignment: Assignment): string | null {
  return RIDERS.find((rider) => rider.id === assignment)?.name ?? null;
}

import type { Parcel } from './tariff';

export type Bike = 'Standard' | 'Cargo';

export type Rider = {
  name: string;
  state: string;
  bike: Bike;
  openJobs: number;
  /** True when the rider is not available to take a job at all. */
  offToday: boolean;
};

/** The riders of the sample day. */
export const RIDERS: readonly Rider[] = [
  { name: 'Anouk', state: 'On a job', bike: 'Standard', openJobs: 2, offToday: false },
  { name: 'Bram', state: 'On a job', bike: 'Cargo', openJobs: 1, offToday: false },
  { name: 'Ines', state: 'Free', bike: 'Standard', openJobs: 0, offToday: false },
  { name: 'Kofi', state: 'On a job', bike: 'Standard', openJobs: 3, offToday: false },
  { name: 'Lena', state: 'Break until 11:00', bike: 'Standard', openJobs: 0, offToday: false },
  { name: 'Tomas', state: 'Off today', bike: 'Cargo', openJobs: 0, offToday: true },
];

export function findRider(name: string): Rider | null {
  return RIDERS.find((rider) => rider.name === name) ?? null;
}

/** Why this rider cannot take the parcel, or null when they can. */
export function riderBlockedReason(
  rider: Rider,
  parcel: Parcel | '',
): string | null {
  if (rider.offToday) return `${rider.name} is off today.`;
  if (parcel === 'cargo' && rider.bike !== 'Cargo') {
    return `${rider.name} rides a standard bike; a cargo load needs a cargo bike.`;
  }
  return null;
}

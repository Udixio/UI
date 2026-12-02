// The tariff, the riders and the customers of the brief. Nothing else is data here.

export type ZoneId = 'A' | 'B' | 'C';
export type ParcelId = 'envelope' | 'box' | 'cargo';
export type ServiceId = 'standard' | 'express';

export interface Zone {
  id: ZoneId;
  km: number;
  /** Standard delivery time, in minutes, counted from the moment the parcel is ready. */
  standardMinutes: number;
  /** Price in euro cents, to keep the sums exact. */
  cents: number;
}

export const ZONES: readonly Zone[] = [
  { id: 'A', km: 3, standardMinutes: 60, cents: 650 },
  { id: 'B', km: 7, standardMinutes: 90, cents: 900 },
  { id: 'C', km: 12, standardMinutes: 120, cents: 1350 },
];

export const EXPRESS_CENTS = 400;
export const CARGO_CENTS = 500;
export const EXPRESS_PICKUP_MINUTES = 15;

export const PARCELS: readonly { id: ParcelId; label: string; detail: string }[] = [
  { id: 'envelope', label: 'Envelope', detail: 'Envelopes and documents' },
  { id: 'box', label: 'Box up to 10 kg', detail: 'Box up to 10 kg' },
  { id: 'cargo', label: 'Cargo up to 80 kg', detail: 'Cargo bike, up to 80 kg' },
];

export const SERVICES: readonly { id: ServiceId; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'express', label: 'Express' },
];

/** The business names that appear on the board of the brief. */
export const ACCOUNTS: readonly string[] = [
  'Corbel Print',
  'Sorrel Dental Lab',
  'Oatfield Bakery',
  'Fennel & Rye Florist',
  'Hartwell Notary',
  'Dr Vance Practice',
];

export const ONE_OFF = 'one-off';

export type RiderState = 'free' | 'on-a-job' | 'break' | 'off';

export interface Rider {
  id: string;
  name: string;
  state: RiderState;
  stateLabel: string;
  bike: 'Standard' | 'Cargo';
  jobs: number;
}

export const RIDERS: readonly Rider[] = [
  { id: 'anouk', name: 'Anouk', state: 'on-a-job', stateLabel: 'On a job', bike: 'Standard', jobs: 2 },
  { id: 'bram', name: 'Bram', state: 'on-a-job', stateLabel: 'On a job', bike: 'Cargo', jobs: 1 },
  { id: 'ines', name: 'Ines', state: 'free', stateLabel: 'Free', bike: 'Standard', jobs: 0 },
  { id: 'kofi', name: 'Kofi', state: 'on-a-job', stateLabel: 'On a job', bike: 'Standard', jobs: 3 },
  { id: 'lena', name: 'Lena', state: 'break', stateLabel: 'Break until 11:00', bike: 'Standard', jobs: 0 },
  { id: 'tomas', name: 'Tomas', state: 'off', stateLabel: 'Off today', bike: 'Cargo', jobs: 0 },
];

/** Why a rider cannot take this delivery, or null when they can. */
export function riderBlockedReason(rider: Rider, parcel: ParcelId): string | null {
  if (rider.state === 'off') return 'Off today.';
  if (rider.state === 'break') return 'On break.';
  if (parcel === 'cargo' && rider.bike !== 'Cargo') return 'Cargo load needs a cargo bike.';
  return null;
}

export function formatEuro(cents: number): string {
  return `€${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

export interface Price {
  parts: { label: string; cents: number }[];
  totalCents: number;
}

export function computePrice(zoneId: ZoneId, service: ServiceId, parcel: ParcelId): Price {
  const zone = ZONES.find((z) => z.id === zoneId) ?? ZONES[0];
  const parts = [{ label: `Zone ${zone.id}`, cents: zone.cents }];
  if (service === 'express') parts.push({ label: 'Express', cents: EXPRESS_CENTS });
  if (parcel === 'cargo') parts.push({ label: 'Cargo', cents: CARGO_CENTS });
  return { parts, totalCents: parts.reduce((sum, p) => sum + p.cents, 0) };
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isTime(value: string): boolean {
  return TIME.test(value);
}

export function toMinutes(value: string): number {
  const m = TIME.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

export function fromMinutes(total: number): string {
  const day = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(day / 60)).padStart(2, '0')}:${String(day % 60).padStart(2, '0')}`;
}

/** Minutes allowed from ready-from to delivery: the zone's standard time, halved for express. */
export function deliveryMinutes(zoneId: ZoneId, service: ServiceId): number {
  const zone = ZONES.find((z) => z.id === zoneId) ?? ZONES[0];
  return service === 'express' ? zone.standardMinutes / 2 : zone.standardMinutes;
}

/** The proposed deliver-by time, or an empty string when ready-from is not a time yet. */
export function proposeDeliverBy(ready: string, zoneId: ZoneId, service: ServiceId): string {
  if (!isTime(ready)) return '';
  return fromMinutes(toMinutes(ready) + deliveryMinutes(zoneId, service));
}

/** Keeps digits, inserts the colon: "1050" becomes "10:50". Idempotent. */
export function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

// Tariff, riders and time helpers of the Halde brief. Prices are kept in cents.

export type Zone = 'A' | 'B' | 'C';
export type Parcel = 'envelope' | 'box' | 'cargo';
export type Service = 'standard' | 'express';
export type CustomerKind = 'account' | 'oneoff';

export const ZONES: Record<
  Zone,
  { distanceKm: number; standardMin: number; priceCents: number }
> = {
  A: { distanceKm: 3, standardMin: 60, priceCents: 650 },
  B: { distanceKm: 7, standardMin: 90, priceCents: 900 },
  C: { distanceKm: 12, standardMin: 120, priceCents: 1350 },
};

export const EXPRESS_SUPPLEMENT_CENTS = 400;
export const CARGO_SUPPLEMENT_CENTS = 500;

export const PARCELS: Record<Parcel, string> = {
  envelope: 'Envelope',
  box: 'Box up to 10 kg',
  cargo: 'Cargo up to 80 kg',
};

export const SERVICES: Record<Service, string> = {
  standard: 'Standard',
  express: 'Express',
};

export type Bike = 'standard' | 'cargo';

export type Rider = {
  name: string;
  state: string;
  bike: Bike;
  openJobs: number;
  /** A rider who is off today cannot take a delivery. */
  available: boolean;
};

export const RIDERS: Rider[] = [
  { name: 'Anouk', state: 'on a job', bike: 'standard', openJobs: 2, available: true },
  { name: 'Bram', state: 'on a job', bike: 'cargo', openJobs: 1, available: true },
  { name: 'Ines', state: 'free', bike: 'standard', openJobs: 0, available: true },
  { name: 'Kofi', state: 'on a job', bike: 'standard', openJobs: 3, available: true },
  { name: 'Lena', state: 'break until 11:00', bike: 'standard', openJobs: 0, available: true },
  { name: 'Tomas', state: 'off today', bike: 'cargo', openJobs: 0, available: false },
];

export const UNASSIGNED = 'Unassigned';

export function formatPrice(cents: number, signed = false): string {
  const text = `€${(cents / 100).toFixed(2)}`;
  return signed ? `+${text}` : text;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutes since midnight, or null when the text is not a 24-hour HH:MM time. */
export function parseTime(text: string): number | null {
  if (!TIME_PATTERN.test(text)) return null;
  const [hours, minutes] = text.split(':').map(Number);
  return hours * 60 + minutes;
}

export function formatTime(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Keeps up to four digits and inserts the colon: idempotent. */
export function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

/** Minutes of the delivery time: express halves the standard time. */
export function deliveryMinutes(zone: Zone, service: Service): number {
  const standard = ZONES[zone].standardMin;
  return service === 'express' ? standard / 2 : standard;
}

/** Deliver by, proposed from ready from, the zone and the service. */
export function proposeDeliverBy(
  readyFrom: string,
  zone: Zone,
  service: Service,
): string | null {
  const ready = parseTime(readyFrom);
  if (ready === null) return null;
  return formatTime(ready + deliveryMinutes(zone, service));
}

export type PriceLine = { label: string; cents: number };

export function priceLines(
  zone: Zone,
  service: Service,
  parcel: Parcel,
): PriceLine[] {
  const lines: PriceLine[] = [
    { label: `Zone ${zone}`, cents: ZONES[zone].priceCents },
  ];
  if (service === 'express')
    lines.push({ label: 'Express', cents: EXPRESS_SUPPLEMENT_CENTS });
  if (parcel === 'cargo')
    lines.push({ label: 'Cargo', cents: CARGO_SUPPLEMENT_CENTS });
  return lines;
}

export function totalCents(lines: PriceLine[]): number {
  return lines.reduce((sum, line) => sum + line.cents, 0);
}

/** "€9.00 + €4.00 = €13.00", or just "€9.00" when there is no supplement. */
export function sumText(lines: PriceLine[]): string {
  const total = formatPrice(totalCents(lines));
  if (lines.length === 1) return total;
  return `${lines.map((line) => formatPrice(line.cents)).join(' + ')} = ${total}`;
}

export function riderSummary(rider: Rider): string {
  const jobs = rider.openJobs === 1 ? '1 open job' : `${rider.openJobs} open jobs`;
  return `${rider.name}: ${rider.state}, ${rider.bike} bike, ${jobs}.`;
}

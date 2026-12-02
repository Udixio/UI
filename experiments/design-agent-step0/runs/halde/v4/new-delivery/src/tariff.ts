// The tariff of the brief. Prices are kept in cents so sums stay exact.

import { formatTime, parseTime } from './time';

export type ZoneId = 'A' | 'B' | 'C';
export type ServiceId = 'standard' | 'express';
export type ParcelId = 'envelope' | 'box' | 'cargo';

export const ZONES: Record<ZoneId, { km: number; standardMinutes: number; cents: number }> = {
  A: { km: 3, standardMinutes: 60, cents: 650 },
  B: { km: 7, standardMinutes: 90, cents: 900 },
  C: { km: 12, standardMinutes: 120, cents: 1350 },
};

export const SERVICES: Record<ServiceId, { label: string; supplementCents: number }> = {
  standard: { label: 'Standard', supplementCents: 0 },
  express: { label: 'Express', supplementCents: 400 },
};

export const PARCELS: Record<ParcelId, { label: string; supplementCents: number }> = {
  envelope: { label: 'Envelope', supplementCents: 0 },
  box: { label: 'Box up to 10 kg', supplementCents: 0 },
  cargo: { label: 'Cargo up to 80 kg', supplementCents: 500 },
};

/** Express is picked up within this many minutes and halves the delivery time. */
export const EXPRESS_PICKUP_MINUTES = 15;

export function formatMoney(cents: number): string {
  return `€${(cents / 100).toFixed(2)}`;
}

export function deliveryMinutes(zone: ZoneId, service: ServiceId): number {
  const standard = ZONES[zone].standardMinutes;
  return service === 'express' ? standard / 2 : standard;
}

export type Price = { totalCents: number; sum: string };

/** The zone price plus the supplements, and the sum written out: €9.00 + €4.00 = €13.00. */
export function price(zone: ZoneId, service: ServiceId, parcel: ParcelId): Price {
  const parts = [ZONES[zone].cents, SERVICES[service].supplementCents, PARCELS[parcel].supplementCents].filter(
    (cents, index) => index === 0 || cents > 0,
  );
  const totalCents = parts.reduce((total, cents) => total + cents, 0);
  const written = parts.map(formatMoney).join(' + ');
  return { totalCents, sum: parts.length > 1 ? `${written} = ${formatMoney(totalCents)}` : written };
}

/** Ready from plus the delivery time of the zone and the service, or null while ready from is not a time. */
export function proposedDeliverBy(readyFrom: string, zone: ZoneId, service: ServiceId): string | null {
  const ready = parseTime(readyFrom);
  return ready === null ? null : formatTime(ready + deliveryMinutes(zone, service));
}

import { formatTime, parseTime } from './time';

export type ZoneId = 'A' | 'B' | 'C';
export type Service = 'standard' | 'express';
export type Parcel = 'envelope' | 'box' | 'cargo';

export type Zone = {
  id: ZoneId;
  upToKm: number;
  standardMinutes: number;
  priceCents: number;
};

/** The client's tariff. The zone is that of the drop-off address. */
export const ZONES: readonly Zone[] = [
  { id: 'A', upToKm: 3, standardMinutes: 60, priceCents: 650 },
  { id: 'B', upToKm: 7, standardMinutes: 90, priceCents: 900 },
  { id: 'C', upToKm: 12, standardMinutes: 120, priceCents: 1350 },
];

export const EXPRESS = {
  priceCents: 400,
  pickupWithinMinutes: 15,
  /** Express halves the delivery time. */
  timeDivisor: 2,
} as const;

export const CARGO = { priceCents: 500, upToKg: 80 } as const;
export const BOX_UP_TO_KG = 10;

export function findZone(id: ZoneId | ''): Zone | null {
  return ZONES.find((zone) => zone.id === id) ?? null;
}

/** Minutes the delivery may take, counted from the moment the parcel is ready. */
export function deliveryMinutes(zone: Zone, service: Service): number {
  return service === 'express'
    ? zone.standardMinutes / EXPRESS.timeDivisor
    : zone.standardMinutes;
}

export function formatPrice(cents: number): string {
  return `€${(cents / 100).toFixed(2)}`;
}

export function formatSupplement(cents: number): string {
  return `+${formatPrice(cents)}`;
}

export type PriceLine = {
  id: 'zone' | 'express' | 'cargo';
  label: string;
  cents: number;
  isSupplement: boolean;
};

export type Price = { lines: PriceLine[]; totalCents: number };

export function computePrice(
  zoneId: ZoneId | '',
  service: Service,
  parcel: Parcel | '',
): Price | null {
  const zone = findZone(zoneId);
  if (!zone) return null;
  const lines: PriceLine[] = [
    {
      id: 'zone',
      label: `Zone ${zone.id}, standard`,
      cents: zone.priceCents,
      isSupplement: false,
    },
  ];
  if (service === 'express') {
    lines.push({
      id: 'express',
      label: 'Express',
      cents: EXPRESS.priceCents,
      isSupplement: true,
    });
  }
  if (parcel === 'cargo') {
    lines.push({
      id: 'cargo',
      label: 'Cargo',
      cents: CARGO.priceCents,
      isSupplement: true,
    });
  }
  return {
    lines,
    totalCents: lines.reduce((sum, line) => sum + line.cents, 0),
  };
}

/** "HH:MM" delivery time proposed from the ready time, the zone and the service. */
export function proposeDeliverBy(
  readyFrom: string,
  zoneId: ZoneId | '',
  service: Service,
): string | null {
  const zone = findZone(zoneId);
  const ready = parseTime(readyFrom);
  if (!zone || ready === null) return null;
  return formatTime(ready + deliveryMinutes(zone, service));
}

/** "HH:MM" by which an express parcel must be picked up. */
export function pickupDeadline(readyFrom: string): string | null {
  const ready = parseTime(readyFrom);
  return ready === null ? null : formatTime(ready + EXPRESS.pickupWithinMinutes);
}

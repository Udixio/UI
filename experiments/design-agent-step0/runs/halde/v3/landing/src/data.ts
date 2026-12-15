// The landing page's data: the brief's sample data, nothing else.

export type Zone = {
  letter: string;
  distance: string;
  standard: string;
  price: string;
};

export type Supplement = {
  name: string;
  meaning: string;
  price: string;
};

export type Load = {
  name: string;
  weight: string | null;
  bike: string | null;
};

export type OpeningHours = {
  days: string;
  time: string;
};

export const zones: Zone[] = [
  { letter: 'A', distance: 'up to 3 km', standard: '60 min', price: '€6.50' },
  { letter: 'B', distance: 'up to 7 km', standard: '90 min', price: '€9.00' },
  { letter: 'C', distance: 'up to 12 km', standard: '120 min', price: '€13.50' },
];

export const supplements: Supplement[] = [
  {
    name: 'Express',
    meaning: 'Picked up within 15 min, delivery time halved.',
    price: '+€4.00',
  },
  {
    name: 'Cargo',
    meaning:
      'Load over 10 kg, up to 80 kg, on a cargo bike. Same delivery time.',
    price: '+€5.00',
  },
];

export const loads: Load[] = [
  { name: 'Envelopes and documents', weight: null, bike: null },
  { name: 'Boxes', weight: 'up to 10 kg', bike: null },
  { name: 'Cargo-bike loads', weight: 'up to 80 kg', bike: 'Cargo bike' },
];

export const hours: OpeningHours[] = [
  { days: 'Monday to Friday', time: '07:30 to 19:00' },
  { days: 'Saturday', time: '09:00 to 14:00' },
];

export const legalLinks: string[] = [
  '[placeholder] Legal',
  '[placeholder] Privacy',
  '[placeholder] Terms',
];

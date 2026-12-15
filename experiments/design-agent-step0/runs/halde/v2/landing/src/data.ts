// The brief's sample data for the landing screen. Nothing else is shown.

export type Zone = {
  letter: string;
  distance: string;
  within: string;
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
  note: string | null;
};

export type Hours = {
  days: string;
  times: string;
};

export const zones: Zone[] = [
  { letter: 'A', distance: 'up to 3 km', within: '60 min', price: '€6.50' },
  { letter: 'B', distance: 'up to 7 km', within: '90 min', price: '€9.00' },
  { letter: 'C', distance: 'up to 12 km', within: '120 min', price: '€13.50' },
];

export const supplements: Supplement[] = [
  {
    name: 'Express',
    meaning: 'Picked up within 15 min, delivery time halved',
    price: '+€4.00',
  },
  {
    name: 'Cargo',
    meaning:
      'Load over 10 kg, up to 80 kg, on a cargo bike; same delivery time',
    price: '+€5.00',
  },
];

export const loads: Load[] = [
  { name: 'Envelopes and documents', weight: null, note: null },
  { name: 'Boxes', weight: 'up to 10 kg', note: null },
  { name: 'Cargo-bike loads', weight: 'up to 80 kg', note: 'on a cargo bike' },
];

export const hours: Hours[] = [
  { days: 'Monday to Friday', times: '07:30 to 19:00' },
  { days: 'Saturday', times: '09:00 to 14:00' },
];

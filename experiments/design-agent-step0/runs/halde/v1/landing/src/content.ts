export const NAV = [
  { href: '#carry', label: 'Carry' },
  { href: '#tariffs', label: 'Tariffs' },
  { href: '#book', label: 'Book' },
  { href: '#who', label: 'Who' },
] as const;

export const SUMMARY = [
  {
    term: 'Carry',
    detail:
      'Envelopes and documents; boxes up to 10 kg; cargo-bike loads up to 80 kg',
  },
  { term: 'Where', detail: 'Up to 12 km from the centre, in zones A, B and C' },
  {
    term: 'By when',
    detail: 'Within 60, 90 or 120 min by zone, counted from ready for pickup',
  },
  { term: 'Price', detail: 'From €6.50', figure: true },
  { term: 'Hours', detail: 'Mon–Fri 07:30–19:00, Sat 09:00–14:00', figure: true },
] as const;

export const CARRY = [
  {
    tag: 'Envelope',
    title: 'Envelopes and documents',
    note: 'Priced by zone alone.',
  },
  {
    tag: 'Box',
    title: 'Boxes up to 10 kg',
    note: 'Priced by zone alone.',
  },
  {
    tag: 'Cargo',
    title: 'Cargo-bike loads up to 80 kg',
    note: 'Carried on a cargo bike. Supplement +€5.00, same delivery time.',
  },
] as const;

export const ZONES = [
  { zone: 'A', distance: 'up to 3 km', within: '60 min', price: '€6.50' },
  { zone: 'B', distance: 'up to 7 km', within: '90 min', price: '€9.00' },
  { zone: 'C', distance: 'up to 12 km', within: '120 min', price: '€13.50' },
] as const;

export const SUPPLEMENTS = [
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
] as const;

export const TARIFF_RULES = [
  { term: 'Zone', rule: 'The zone is that of the drop-off address.' },
  {
    term: 'Clock',
    rule: 'The delivery time counts from the moment the parcel is ready for pickup.',
  },
] as const;

export const HOURS = [
  { days: 'Monday to Friday', time: '07:30–19:00' },
  { days: 'Saturday', time: '09:00–14:00' },
] as const;

export const LEGAL = [
  '[placeholder] Legal notice',
  '[placeholder] Privacy',
  '[placeholder] Terms',
] as const;

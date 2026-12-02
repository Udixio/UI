/** The brief's sample data for the dispatch board, at the sample moment. */

export const BOARD_MOMENT = { date: 'Tue 14 Apr', time: '10:42' } as const;

export type Bike = 'Standard' | 'Cargo';
export type RiderState = 'On a job' | 'Free' | 'Break' | 'Off';
export type Service = 'Standard' | 'Express';
export type Load = 'Envelope' | 'Box' | 'Cargo';
export type Zone = 'A' | 'B' | 'C';
export type JobState =
  'unassigned' | 'assigned' | 'picked-up' | 'late' | 'problem' | 'delivered';

export interface Rider {
  name: string;
  /** The state the rider has before any job is counted. */
  baseState: RiderState;
  /** Time the break ends, when the rider is on a break. */
  breakUntil?: string;
  bike: Bike;
}

export interface Place {
  business: string;
  street: string;
}

export interface Job {
  id: string;
  state: JobState;
  /** Time of the delivery, when the job is delivered. */
  deliveredAt?: string;
  /** What went wrong, when the job has a problem. */
  problem?: string;
  service: Service;
  load: Load;
  pickup: Place;
  dropoff: Place;
  zone: Zone;
  readyFrom: string;
  deliverBy: string;
  rider: string | null;
}

export const RIDERS: readonly Rider[] = [
  { name: 'Anouk', baseState: 'On a job', bike: 'Standard' },
  { name: 'Bram', baseState: 'On a job', bike: 'Cargo' },
  { name: 'Ines', baseState: 'Free', bike: 'Standard' },
  { name: 'Kofi', baseState: 'On a job', bike: 'Standard' },
  { name: 'Lena', baseState: 'Break', breakUntil: '11:00', bike: 'Standard' },
  { name: 'Tomas', baseState: 'Off', bike: 'Cargo' },
];

const place = (business: string, street: string): Place => ({
  business,
  street,
});

const CORBEL = place('Corbel Print', '14 Foundry Lane');
const SORREL = place('Sorrel Dental Lab', '51 Mill Road');
const OATFIELD = place('Oatfield Bakery', '2 Market Row');
const HARTWELL = place('Hartwell Notary', '3 Canal Street');
const FENNEL = place('Fennel & Rye Florist', '9 Chapel Lane');
const VANCE = place('Dr Vance Practice', '8 Station Square');
const QUAY = place('Quay Canteen', '77 Harbour Road');
const REGISTRY = place('Court Registry', '1 Assize Street');
const PELL = place('Pell Orthodontics', '19 Linden Avenue');
const TANNERY = place('Tannery Arts Centre', '40 Weir Street');
const NORTHGATE = place('Northgate School', '5 Northgate');

export const JOBS: readonly Job[] = [
  {
    id: 'H-2291',
    state: 'unassigned',
    service: 'Express',
    load: 'Envelope',
    pickup: CORBEL,
    dropoff: HARTWELL,
    zone: 'A',
    readyFrom: '10:42',
    deliverBy: '11:12',
    rider: null,
  },
  {
    id: 'H-2292',
    state: 'unassigned',
    service: 'Standard',
    load: 'Box',
    pickup: SORREL,
    dropoff: VANCE,
    zone: 'B',
    readyFrom: '10:40',
    deliverBy: '12:10',
    rider: null,
  },
  {
    id: 'H-2293',
    state: 'unassigned',
    service: 'Standard',
    load: 'Cargo',
    pickup: OATFIELD,
    dropoff: QUAY,
    zone: 'C',
    readyFrom: '10:30',
    deliverBy: '12:30',
    rider: null,
  },
  {
    id: 'H-2284',
    state: 'assigned',
    service: 'Standard',
    load: 'Envelope',
    pickup: HARTWELL,
    dropoff: REGISTRY,
    zone: 'A',
    readyFrom: '10:30',
    deliverBy: '11:30',
    rider: 'Anouk',
  },
  {
    id: 'H-2286',
    state: 'picked-up',
    service: 'Express',
    load: 'Box',
    pickup: SORREL,
    dropoff: PELL,
    zone: 'B',
    readyFrom: '10:10',
    deliverBy: '10:55',
    rider: 'Kofi',
  },
  {
    id: 'H-2287',
    state: 'late',
    service: 'Standard',
    load: 'Box',
    pickup: CORBEL,
    dropoff: TANNERY,
    zone: 'B',
    readyFrom: '09:00',
    deliverBy: '10:30',
    rider: 'Anouk',
  },
  {
    id: 'H-2288',
    state: 'picked-up',
    service: 'Standard',
    load: 'Cargo',
    pickup: OATFIELD,
    dropoff: NORTHGATE,
    zone: 'C',
    readyFrom: '09:45',
    deliverBy: '11:45',
    rider: 'Bram',
  },
  {
    id: 'H-2289',
    state: 'assigned',
    service: 'Standard',
    load: 'Box',
    pickup: FENNEL,
    dropoff: HARTWELL,
    zone: 'A',
    readyFrom: '10:50',
    deliverBy: '11:50',
    rider: 'Kofi',
  },
  {
    id: 'H-2279',
    state: 'delivered',
    deliveredAt: '10:18',
    service: 'Standard',
    load: 'Box',
    pickup: CORBEL,
    dropoff: SORREL,
    zone: 'B',
    readyFrom: '09:10',
    deliverBy: '10:40',
    rider: 'Ines',
  },
  {
    id: 'H-2281',
    state: 'delivered',
    deliveredAt: '10:31',
    service: 'Express',
    load: 'Box',
    pickup: OATFIELD,
    dropoff: REGISTRY,
    zone: 'A',
    readyFrom: '10:05',
    deliverBy: '10:35',
    rider: 'Lena',
  },
  {
    id: 'H-2283',
    state: 'delivered',
    deliveredAt: '09:57',
    service: 'Standard',
    load: 'Box',
    pickup: FENNEL,
    dropoff: QUAY,
    zone: 'C',
    readyFrom: '08:45',
    deliverBy: '10:45',
    rider: 'Bram',
  },
  {
    id: 'H-2285',
    state: 'problem',
    problem: 'nobody at drop-off',
    service: 'Standard',
    load: 'Envelope',
    pickup: VANCE,
    dropoff: PELL,
    zone: 'B',
    readyFrom: '09:20',
    deliverBy: '10:50',
    rider: 'Kofi',
  },
];

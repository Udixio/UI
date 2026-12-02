// The brief's sample data, as written. Sample moment: Tuesday 14 April, 10:42.

export type Service = 'Standard' | 'Express';
export type Load = 'Envelope' | 'Box' | 'Cargo';
export type Zone = 'A' | 'B' | 'C';
export type Bike = 'Standard' | 'Cargo';
export type JobStatus =
  | 'unassigned'
  | 'assigned'
  | 'picked-up'
  | 'delivered'
  | 'problem';
export type RiderName = 'Anouk' | 'Bram' | 'Ines' | 'Kofi' | 'Lena' | 'Tomas';
export type RiderState = 'on-a-job' | 'free' | 'break' | 'off';

export interface Place {
  name: string;
  address: string;
}

export interface Job {
  id: string;
  status: JobStatus;
  /** Picked up and past its deliver-by time. */
  late?: boolean;
  /** What went wrong, for a job in the problem state. */
  problem?: string;
  /** Time of delivery, for a delivered job. */
  deliveredAt?: string;
  service: Service;
  load: Load;
  pickup: Place;
  dropoff: Place;
  zone: Zone;
  readyFrom: string;
  deliverBy: string;
  rider: RiderName | null;
}

export interface Rider {
  name: RiderName;
  state: RiderState;
  /** The end of the break, for a rider on a break. */
  breakUntil?: string;
  bike: Bike;
}

export const SAMPLE_DATE = 'Tue 14 Apr';
export const SAMPLE_TIME = '10:42';

export const RIDERS: readonly Rider[] = [
  { name: 'Anouk', state: 'on-a-job', bike: 'Standard' },
  { name: 'Bram', state: 'on-a-job', bike: 'Cargo' },
  { name: 'Ines', state: 'free', bike: 'Standard' },
  { name: 'Kofi', state: 'on-a-job', bike: 'Standard' },
  { name: 'Lena', state: 'break', breakUntil: '11:00', bike: 'Standard' },
  { name: 'Tomas', state: 'off', bike: 'Cargo' },
];

const corbel: Place = { name: 'Corbel Print', address: '14 Foundry Lane' };
const sorrel: Place = { name: 'Sorrel Dental Lab', address: '51 Mill Road' };
const oatfield: Place = { name: 'Oatfield Bakery', address: '2 Market Row' };
const hartwell: Place = { name: 'Hartwell Notary', address: '3 Canal Street' };
const fennel: Place = { name: 'Fennel & Rye Florist', address: '9 Chapel Lane' };
const vance: Place = { name: 'Dr Vance Practice', address: '8 Station Square' };
const pell: Place = { name: 'Pell Orthodontics', address: '19 Linden Avenue' };
const quay: Place = { name: 'Quay Canteen', address: '77 Harbour Road' };
const registry: Place = { name: 'Court Registry', address: '1 Assize Street' };

export const JOBS: readonly Job[] = [
  {
    id: 'H-2291',
    status: 'unassigned',
    service: 'Express',
    load: 'Envelope',
    pickup: corbel,
    dropoff: hartwell,
    zone: 'A',
    readyFrom: '10:42',
    deliverBy: '11:12',
    rider: null,
  },
  {
    id: 'H-2292',
    status: 'unassigned',
    service: 'Standard',
    load: 'Box',
    pickup: sorrel,
    dropoff: vance,
    zone: 'B',
    readyFrom: '10:40',
    deliverBy: '12:10',
    rider: null,
  },
  {
    id: 'H-2293',
    status: 'unassigned',
    service: 'Standard',
    load: 'Cargo',
    pickup: oatfield,
    dropoff: quay,
    zone: 'C',
    readyFrom: '10:30',
    deliverBy: '12:30',
    rider: null,
  },
  {
    id: 'H-2284',
    status: 'assigned',
    service: 'Standard',
    load: 'Envelope',
    pickup: hartwell,
    dropoff: registry,
    zone: 'A',
    readyFrom: '10:30',
    deliverBy: '11:30',
    rider: 'Anouk',
  },
  {
    id: 'H-2286',
    status: 'picked-up',
    service: 'Express',
    load: 'Box',
    pickup: sorrel,
    dropoff: pell,
    zone: 'B',
    readyFrom: '10:10',
    deliverBy: '10:55',
    rider: 'Kofi',
  },
  {
    id: 'H-2287',
    status: 'picked-up',
    late: true,
    service: 'Standard',
    load: 'Box',
    pickup: corbel,
    dropoff: { name: 'Tannery Arts Centre', address: '40 Weir Street' },
    zone: 'B',
    readyFrom: '09:00',
    deliverBy: '10:30',
    rider: 'Anouk',
  },
  {
    id: 'H-2288',
    status: 'picked-up',
    service: 'Standard',
    load: 'Cargo',
    pickup: oatfield,
    dropoff: { name: 'Northgate School', address: '5 Northgate' },
    zone: 'C',
    readyFrom: '09:45',
    deliverBy: '11:45',
    rider: 'Bram',
  },
  {
    id: 'H-2289',
    status: 'assigned',
    service: 'Standard',
    load: 'Box',
    pickup: fennel,
    dropoff: hartwell,
    zone: 'A',
    readyFrom: '10:50',
    deliverBy: '11:50',
    rider: 'Kofi',
  },
  {
    id: 'H-2279',
    status: 'delivered',
    deliveredAt: '10:18',
    service: 'Standard',
    load: 'Box',
    pickup: corbel,
    dropoff: sorrel,
    zone: 'B',
    readyFrom: '09:10',
    deliverBy: '10:40',
    rider: 'Ines',
  },
  {
    id: 'H-2281',
    status: 'delivered',
    deliveredAt: '10:31',
    service: 'Express',
    load: 'Box',
    pickup: oatfield,
    dropoff: registry,
    zone: 'A',
    readyFrom: '10:05',
    deliverBy: '10:35',
    rider: 'Lena',
  },
  {
    id: 'H-2283',
    status: 'delivered',
    deliveredAt: '09:57',
    service: 'Standard',
    load: 'Box',
    pickup: fennel,
    dropoff: quay,
    zone: 'C',
    readyFrom: '08:45',
    deliverBy: '10:45',
    rider: 'Bram',
  },
  {
    id: 'H-2285',
    status: 'problem',
    problem: 'Nobody at drop-off',
    service: 'Standard',
    load: 'Envelope',
    pickup: vance,
    dropoff: pell,
    zone: 'B',
    readyFrom: '09:20',
    deliverBy: '10:50',
    rider: 'Kofi',
  },
];

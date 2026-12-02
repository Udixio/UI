export type Service = 'Standard' | 'Express';
export type Load = 'Envelope' | 'Box' | 'Cargo';
export type Zone = 'A' | 'B' | 'C';
export type BikeKind = 'Standard' | 'Cargo';

export type Party = { name: string; address: string };

export type JobState =
  | { kind: 'unassigned' }
  | { kind: 'assigned' }
  | { kind: 'picked-up' }
  | { kind: 'late' }
  | { kind: 'problem'; reason: string }
  | { kind: 'delivered'; at: string };

export type Job = {
  id: string;
  state: JobState;
  service: Service;
  load: Load;
  pickup: Party;
  dropOff: Party;
  zone: Zone;
  readyFrom: string;
  deliverBy: string;
  rider: string | null;
};

export type RiderStatus =
  | { kind: 'on-job' }
  | { kind: 'free' }
  | { kind: 'break'; until: string }
  | { kind: 'off' };

export type Rider = { name: string; status: RiderStatus; bike: BikeKind };

/** The sample moment of the board. */
export const BOARD_DAY = 'Tue 14 Apr';
export const BOARD_TIME = '10:42';

const corbel: Party = { name: 'Corbel Print', address: '14 Foundry Lane' };
const sorrel: Party = { name: 'Sorrel Dental Lab', address: '51 Mill Road' };
const oatfield: Party = { name: 'Oatfield Bakery', address: '2 Market Row' };
const hartwell: Party = { name: 'Hartwell Notary', address: '3 Canal Street' };
const fennel: Party = { name: 'Fennel & Rye Florist', address: '9 Chapel Lane' };
const vance: Party = { name: 'Dr Vance Practice', address: '8 Station Square' };
const quay: Party = { name: 'Quay Canteen', address: '77 Harbour Road' };
const court: Party = { name: 'Court Registry', address: '1 Assize Street' };
const pell: Party = { name: 'Pell Orthodontics', address: '19 Linden Avenue' };
const tannery: Party = { name: 'Tannery Arts Centre', address: '40 Weir Street' };
const northgate: Party = { name: 'Northgate School', address: '5 Northgate' };

export const INITIAL_JOBS: Job[] = [
  { id: 'H-2291', state: { kind: 'unassigned' }, service: 'Express', load: 'Envelope', pickup: corbel, dropOff: hartwell, zone: 'A', readyFrom: '10:42', deliverBy: '11:12', rider: null },
  { id: 'H-2292', state: { kind: 'unassigned' }, service: 'Standard', load: 'Box', pickup: sorrel, dropOff: vance, zone: 'B', readyFrom: '10:40', deliverBy: '12:10', rider: null },
  { id: 'H-2293', state: { kind: 'unassigned' }, service: 'Standard', load: 'Cargo', pickup: oatfield, dropOff: quay, zone: 'C', readyFrom: '10:30', deliverBy: '12:30', rider: null },
  { id: 'H-2284', state: { kind: 'assigned' }, service: 'Standard', load: 'Envelope', pickup: hartwell, dropOff: court, zone: 'A', readyFrom: '10:30', deliverBy: '11:30', rider: 'Anouk' },
  { id: 'H-2286', state: { kind: 'picked-up' }, service: 'Express', load: 'Box', pickup: sorrel, dropOff: pell, zone: 'B', readyFrom: '10:10', deliverBy: '10:55', rider: 'Kofi' },
  { id: 'H-2287', state: { kind: 'late' }, service: 'Standard', load: 'Box', pickup: corbel, dropOff: tannery, zone: 'B', readyFrom: '09:00', deliverBy: '10:30', rider: 'Anouk' },
  { id: 'H-2288', state: { kind: 'picked-up' }, service: 'Standard', load: 'Cargo', pickup: oatfield, dropOff: northgate, zone: 'C', readyFrom: '09:45', deliverBy: '11:45', rider: 'Bram' },
  { id: 'H-2289', state: { kind: 'assigned' }, service: 'Standard', load: 'Box', pickup: fennel, dropOff: hartwell, zone: 'A', readyFrom: '10:50', deliverBy: '11:50', rider: 'Kofi' },
  { id: 'H-2279', state: { kind: 'delivered', at: '10:18' }, service: 'Standard', load: 'Box', pickup: corbel, dropOff: sorrel, zone: 'B', readyFrom: '09:10', deliverBy: '10:40', rider: 'Ines' },
  { id: 'H-2281', state: { kind: 'delivered', at: '10:31' }, service: 'Express', load: 'Box', pickup: oatfield, dropOff: court, zone: 'A', readyFrom: '10:05', deliverBy: '10:35', rider: 'Lena' },
  { id: 'H-2283', state: { kind: 'delivered', at: '09:57' }, service: 'Standard', load: 'Box', pickup: fennel, dropOff: quay, zone: 'C', readyFrom: '08:45', deliverBy: '10:45', rider: 'Bram' },
  { id: 'H-2285', state: { kind: 'problem', reason: 'nobody at drop-off' }, service: 'Standard', load: 'Envelope', pickup: vance, dropOff: pell, zone: 'B', readyFrom: '09:20', deliverBy: '10:50', rider: 'Kofi' },
];

export const RIDERS: Rider[] = [
  { name: 'Anouk', status: { kind: 'on-job' }, bike: 'Standard' },
  { name: 'Bram', status: { kind: 'on-job' }, bike: 'Cargo' },
  { name: 'Ines', status: { kind: 'free' }, bike: 'Standard' },
  { name: 'Kofi', status: { kind: 'on-job' }, bike: 'Standard' },
  { name: 'Lena', status: { kind: 'break', until: '11:00' }, bike: 'Standard' },
  { name: 'Tomas', status: { kind: 'off' }, bike: 'Cargo' },
];

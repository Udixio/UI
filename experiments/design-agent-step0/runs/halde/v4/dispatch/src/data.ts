import type { Job, Rider } from './board';

/** The sample moment of the board. */
export const boardMoment = 'Tue 14 Apr 10:42';

export const riders: Rider[] = [
  { name: 'Anouk', availability: { kind: 'working' }, bike: 'Standard' },
  { name: 'Bram', availability: { kind: 'working' }, bike: 'Cargo' },
  { name: 'Ines', availability: { kind: 'working' }, bike: 'Standard' },
  { name: 'Kofi', availability: { kind: 'working' }, bike: 'Standard' },
  {
    name: 'Lena',
    availability: { kind: 'break', until: '11:00' },
    bike: 'Standard',
  },
  { name: 'Tomas', availability: { kind: 'off' }, bike: 'Cargo' },
];

const corbel = { business: 'Corbel Print', street: '14 Foundry Lane' };
const hartwell = { business: 'Hartwell Notary', street: '3 Canal Street' };
const sorrel = { business: 'Sorrel Dental Lab', street: '51 Mill Road' };
const vance = { business: 'Dr Vance Practice', street: '8 Station Square' };
const oatfield = { business: 'Oatfield Bakery', street: '2 Market Row' };
const quay = { business: 'Quay Canteen', street: '77 Harbour Road' };
const registry = { business: 'Court Registry', street: '1 Assize Street' };
const pell = { business: 'Pell Orthodontics', street: '19 Linden Avenue' };
const tannery = { business: 'Tannery Arts Centre', street: '40 Weir Street' };
const northgate = { business: 'Northgate School', street: '5 Northgate' };
const fennel = { business: 'Fennel & Rye Florist', street: '9 Chapel Lane' };

export const initialJobs: Job[] = [
  {
    id: 'H-2291',
    state: { kind: 'unassigned' },
    service: 'Express',
    load: 'Envelope',
    pickup: corbel,
    dropOff: hartwell,
    zone: 'A',
    readyFrom: '10:42',
    deliverBy: '11:12',
    rider: null,
  },
  {
    id: 'H-2292',
    state: { kind: 'unassigned' },
    service: 'Standard',
    load: 'Box',
    pickup: sorrel,
    dropOff: vance,
    zone: 'B',
    readyFrom: '10:40',
    deliverBy: '12:10',
    rider: null,
  },
  {
    id: 'H-2293',
    state: { kind: 'unassigned' },
    service: 'Standard',
    load: 'Cargo',
    pickup: oatfield,
    dropOff: quay,
    zone: 'C',
    readyFrom: '10:30',
    deliverBy: '12:30',
    rider: null,
  },
  {
    id: 'H-2284',
    state: { kind: 'assigned' },
    service: 'Standard',
    load: 'Envelope',
    pickup: hartwell,
    dropOff: registry,
    zone: 'A',
    readyFrom: '10:30',
    deliverBy: '11:30',
    rider: 'Anouk',
  },
  {
    id: 'H-2286',
    state: { kind: 'picked-up' },
    service: 'Express',
    load: 'Box',
    pickup: sorrel,
    dropOff: pell,
    zone: 'B',
    readyFrom: '10:10',
    deliverBy: '10:55',
    rider: 'Kofi',
  },
  {
    id: 'H-2287',
    state: { kind: 'late' },
    service: 'Standard',
    load: 'Box',
    pickup: corbel,
    dropOff: tannery,
    zone: 'B',
    readyFrom: '09:00',
    deliverBy: '10:30',
    rider: 'Anouk',
  },
  {
    id: 'H-2288',
    state: { kind: 'picked-up' },
    service: 'Standard',
    load: 'Cargo',
    pickup: oatfield,
    dropOff: northgate,
    zone: 'C',
    readyFrom: '09:45',
    deliverBy: '11:45',
    rider: 'Bram',
  },
  {
    id: 'H-2289',
    state: { kind: 'assigned' },
    service: 'Standard',
    load: 'Box',
    pickup: fennel,
    dropOff: hartwell,
    zone: 'A',
    readyFrom: '10:50',
    deliverBy: '11:50',
    rider: 'Kofi',
  },
  {
    id: 'H-2279',
    state: { kind: 'delivered', at: '10:18' },
    service: 'Standard',
    load: 'Box',
    pickup: corbel,
    dropOff: sorrel,
    zone: 'B',
    readyFrom: '09:10',
    deliverBy: '10:40',
    rider: 'Ines',
  },
  {
    id: 'H-2281',
    state: { kind: 'delivered', at: '10:31' },
    service: 'Express',
    load: 'Box',
    pickup: oatfield,
    dropOff: registry,
    zone: 'A',
    readyFrom: '10:05',
    deliverBy: '10:35',
    rider: 'Lena',
  },
  {
    id: 'H-2283',
    state: { kind: 'delivered', at: '09:57' },
    service: 'Standard',
    load: 'Box',
    pickup: fennel,
    dropOff: quay,
    zone: 'C',
    readyFrom: '08:45',
    deliverBy: '10:45',
    rider: 'Bram',
  },
  {
    id: 'H-2285',
    state: { kind: 'problem', detail: 'nobody at drop-off' },
    service: 'Standard',
    load: 'Envelope',
    pickup: vance,
    dropOff: pell,
    zone: 'B',
    readyFrom: '09:20',
    deliverBy: '10:50',
    rider: 'Kofi',
  },
];

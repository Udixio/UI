// The delivery form: its state, its sample entry and its checks.

import type { Assignment } from './riders';
import { parseTime } from './time';
import { proposedDeliverBy, type ParcelId, type ServiceId, type ZoneId } from './tariff';

export type CustomerKind = 'account' | 'oneoff';

export type DeliveryForm = {
  customerKind: CustomerKind;
  account: string;
  callerName: string;
  callerPhone: string;
  pickupAddress: string;
  pickupContact: string;
  readyFrom: string;
  dropAddress: string;
  dropContact: string;
  dropPhone: string;
  zone: ZoneId;
  parcel: ParcelId;
  service: ServiceId;
  /** What the dispatcher typed in Deliver by, or null while it follows the proposal. */
  deliverByOverride: string | null;
  note: string;
  rider: Assignment;
};

/** The sample entry of the brief. */
export const SAMPLE_ENTRY: DeliveryForm = {
  customerKind: 'account',
  account: 'Corbel Print',
  callerName: '',
  callerPhone: '',
  pickupAddress: '14 Foundry Lane',
  pickupContact: 'Mara',
  readyFrom: '10:50',
  dropAddress: 'Tannery Arts Centre, 40 Weir Street',
  dropContact: 'front desk',
  dropPhone: '[placeholder] phone',
  zone: 'B',
  parcel: 'box',
  service: 'express',
  deliverByOverride: null,
  note: 'Goods entrance at the back',
  rider: 'ines',
};

export type FieldKey =
  | 'account'
  | 'callerName'
  | 'callerPhone'
  | 'pickupAddress'
  | 'pickupContact'
  | 'readyFrom'
  | 'dropAddress'
  | 'dropContact'
  | 'dropPhone'
  | 'deliverBy';

export type FieldErrors = Partial<Record<FieldKey, string>>;

export const fieldId = (key: FieldKey | 'note'): string => `field-${key}`;

export function deliverBy(form: DeliveryForm): string {
  return form.deliverByOverride ?? proposedDeliverBy(form.readyFrom, form.zone, form.service) ?? '';
}

const isBlank = (value: string): boolean => value.trim() === '';

/** Errors in the order of the boxes. Each one names its field. */
export function validate(form: DeliveryForm): FieldErrors {
  const errors: FieldErrors = {};
  if (form.customerKind === 'account') {
    if (isBlank(form.account)) errors.account = 'Account name is empty.';
  } else {
    if (isBlank(form.callerName)) errors.callerName = 'Caller name is empty.';
    if (isBlank(form.callerPhone)) errors.callerPhone = 'Caller phone is empty.';
  }
  if (isBlank(form.pickupAddress)) errors.pickupAddress = 'Pickup address is empty.';
  if (isBlank(form.pickupContact)) errors.pickupContact = 'Pickup contact name is empty.';
  const ready = parseTime(form.readyFrom);
  if (ready === null) errors.readyFrom = 'Ready from is not a time. Write it like 10:50.';
  if (isBlank(form.dropAddress)) errors.dropAddress = 'Drop-off address is empty.';
  if (isBlank(form.dropContact)) errors.dropContact = 'Drop-off contact name is empty.';
  if (isBlank(form.dropPhone)) errors.dropPhone = 'Drop-off phone is empty.';
  const due = parseTime(deliverBy(form));
  if (due === null) errors.deliverBy = 'Deliver by is not a time. Write it like 11:35.';
  else if (ready !== null && due <= ready) errors.deliverBy = 'Deliver by is not after ready from.';
  return errors;
}

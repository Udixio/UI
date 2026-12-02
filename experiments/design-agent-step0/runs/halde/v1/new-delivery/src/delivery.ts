import { findRider, riderBlockedReason } from './riders';
import {
  computePrice,
  proposeDeliverBy,
  type Parcel,
  type Service,
  type ZoneId,
} from './tariff';
import { parseTime } from './time';

export const NO_RIDER = 'none';

export type CustomerKind = 'account' | 'oneoff';

export type Delivery = {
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
  zone: ZoneId | '';
  parcel: Parcel | '';
  service: Service;
  /** What the dispatcher typed in "Deliver by"; null while the proposal stands. */
  deliverByOverride: string | null;
  note: string;
  rider: string;
};

/** The sample entry of the brief. */
export const SAMPLE_DELIVERY: Delivery = {
  customerKind: 'account',
  account: 'Corbel Print',
  callerName: '',
  callerPhone: '',
  pickupAddress: '14 Foundry Lane',
  pickupContact: 'Mara',
  readyFrom: '10:50',
  dropAddress: 'Tannery Arts Centre, 40 Weir Street',
  dropContact: 'front desk',
  dropPhone: '[placeholder]',
  zone: 'B',
  parcel: 'box',
  service: 'express',
  deliverByOverride: null,
  note: 'Goods entrance at the back',
  rider: 'Ines',
};

export const BLANK_DELIVERY: Delivery = {
  customerKind: 'account',
  account: '',
  callerName: '',
  callerPhone: '',
  pickupAddress: '',
  pickupContact: '',
  readyFrom: '',
  dropAddress: '',
  dropContact: '',
  dropPhone: '',
  zone: '',
  parcel: '',
  service: 'standard',
  deliverByOverride: null,
  note: '',
  rider: NO_RIDER,
};

export function proposedDeliverBy(delivery: Delivery): string | null {
  return proposeDeliverBy(delivery.readyFrom, delivery.zone, delivery.service);
}

export function effectiveDeliverBy(delivery: Delivery): string {
  return delivery.deliverByOverride ?? proposedDeliverBy(delivery) ?? '';
}

/** The assigned rider, or NO_RIDER when none is set or the parcel rules them out. */
export function effectiveRider(delivery: Delivery): string {
  const rider = findRider(delivery.rider);
  if (!rider || riderBlockedReason(rider, delivery.parcel)) return NO_RIDER;
  return rider.name;
}

/** Set when the chosen rider was dropped because of the parcel. */
export function droppedRiderReason(delivery: Delivery): string | null {
  const rider = findRider(delivery.rider);
  return rider ? riderBlockedReason(rider, delivery.parcel) : null;
}

export function priceOf(delivery: Delivery) {
  return computePrice(delivery.zone, delivery.service, delivery.parcel);
}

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
  | 'zone'
  | 'parcel'
  | 'deliverBy';

export type FieldErrors = Partial<Record<FieldKey, string>>;

const isBlank = (value: string) => value.trim() === '';

export function validate(delivery: Delivery): FieldErrors {
  const errors: FieldErrors = {};
  if (delivery.customerKind === 'account') {
    if (isBlank(delivery.account)) errors.account = 'Enter the account.';
  } else {
    if (isBlank(delivery.callerName)) errors.callerName = 'Enter the name.';
    if (isBlank(delivery.callerPhone)) errors.callerPhone = 'Enter the phone.';
  }
  if (isBlank(delivery.pickupAddress)) errors.pickupAddress = 'Enter the address.';
  if (isBlank(delivery.pickupContact)) errors.pickupContact = 'Enter the contact.';
  const ready = parseTime(delivery.readyFrom);
  if (ready === null) errors.readyFrom = 'Use HH:MM.';
  if (isBlank(delivery.dropAddress)) errors.dropAddress = 'Enter the address.';
  if (isBlank(delivery.dropContact)) errors.dropContact = 'Enter the contact.';
  if (isBlank(delivery.dropPhone)) errors.dropPhone = 'Enter the phone.';
  if (!delivery.zone) errors.zone = 'Pick the zone of the drop-off address.';
  if (!delivery.parcel) errors.parcel = 'Pick the parcel.';
  const deliverBy = parseTime(effectiveDeliverBy(delivery));
  if (deliverBy === null) errors.deliverBy = 'Use HH:MM.';
  else if (ready !== null && deliverBy <= ready) {
    errors.deliverBy = 'Must be after ready from.';
  }
  return errors;
}

export const FIELD_LABELS: Record<FieldKey, string> = {
  account: 'account',
  callerName: 'caller name',
  callerPhone: 'caller phone',
  pickupAddress: 'pickup address',
  pickupContact: 'pickup contact',
  readyFrom: 'ready from',
  dropAddress: 'drop-off address',
  dropContact: 'drop-off contact',
  dropPhone: 'drop-off phone',
  zone: 'zone',
  parcel: 'parcel',
  deliverBy: 'deliver by',
};

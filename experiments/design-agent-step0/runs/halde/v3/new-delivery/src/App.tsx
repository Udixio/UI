import { useState } from 'react';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { PricePanel, type PanelMessage } from './PricePanel';
import {
  maskTime,
  parseTime,
  PARCELS,
  proposeDeliverBy,
  RIDERS,
  riderSummary,
  SERVICES,
  UNASSIGNED,
  ZONES,
  type CustomerKind,
  type Parcel,
  type Service,
  type Zone,
} from './tariff';
import { ChoiceRow, Field, Line, SquareButton, WaybillBox, type Choice } from './ui';

type Form = {
  customerKind: CustomerKind;
  accountName: string;
  callerName: string;
  callerPhone: string;
  pickupAddress: string;
  pickupContact: string;
  readyFrom: string;
  dropAddress: string;
  dropContact: string;
  dropPhone: string;
  zone: Zone;
  parcel: Parcel;
  service: Service;
  /** Deliver by as typed by the dispatcher; null while the proposal stands. */
  deliverByEdit: string | null;
  note: string;
  rider: string;
};

// The brief's sample entry.
const SAMPLE: Form = {
  customerKind: 'account',
  accountName: 'Corbel Print',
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
  deliverByEdit: null,
  note: 'Goods entrance at the back',
  rider: 'Ines',
};

const CUSTOMER_CHOICES: Choice<CustomerKind>[] = [
  { value: 'account', label: 'Business account' },
  { value: 'oneoff', label: 'One-off caller' },
];

const PARCEL_CHOICES: Choice<Parcel>[] = (
  Object.keys(PARCELS) as Parcel[]
).map((value) => ({ value, label: PARCELS[value] }));

const SERVICE_CHOICES: Choice<Service>[] = (
  Object.keys(SERVICES) as Service[]
).map((value) => ({ value, label: SERVICES[value] }));

const ZONE_CHOICES: Choice<Zone>[] = (Object.keys(ZONES) as Zone[]).map(
  (value) => ({
    value,
    label: `Zone ${value}, up to ${ZONES[value].distanceKm} km`,
    mono: true,
  }),
);

type Errors = Partial<Record<string, string>>;

function validate(form: Form, deliverBy: string): Errors {
  const errors: Errors = {};
  if (form.customerKind === 'account') {
    if (!form.accountName.trim()) errors.accountName = 'Account name is empty.';
  } else {
    if (!form.callerName.trim()) errors.callerName = 'Caller name is empty.';
    if (!form.callerPhone.trim()) errors.callerPhone = 'Caller phone is empty.';
  }
  if (!form.pickupAddress.trim())
    errors.pickupAddress = 'Pickup address is empty.';
  if (!form.pickupContact.trim())
    errors.pickupContact = 'Pickup contact name is empty.';
  if (!form.readyFrom) errors.readyFrom = 'Ready from is empty.';
  else if (parseTime(form.readyFrom) === null)
    errors.readyFrom = 'Ready from is not a time. Write it as 10:50.';
  if (!form.dropAddress.trim())
    errors.dropAddress = 'Drop-off address is empty.';
  if (!form.dropContact.trim())
    errors.dropContact = 'Drop-off contact name is empty.';
  if (!form.dropPhone.trim()) errors.dropPhone = 'Drop-off phone is empty.';
  const ready = parseTime(form.readyFrom);
  const by = parseTime(deliverBy);
  if (!deliverBy) errors.deliverBy = 'Deliver by is empty.';
  else if (by === null)
    errors.deliverBy = 'Deliver by is not a time. Write it as 11:35.';
  else if (ready !== null && by <= ready)
    errors.deliverBy = 'Deliver by is not after ready from.';
  return errors;
}

export default function App() {
  const [form, setForm] = useState<Form>(SAMPLE);
  const [attempted, setAttempted] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  const set = (patch: Partial<Form>) => setForm((prev) => ({ ...prev, ...patch }));

  const proposed = proposeDeliverBy(form.readyFrom, form.zone, form.service);
  const deliverBy = form.deliverByEdit ?? proposed ?? '';
  const errors = validate(form, deliverBy);
  const errorList = Object.values(errors);
  const shown: Errors = attempted ? errors : {};

  const snapshot = JSON.stringify({ ...form, deliverBy });
  const riderName = form.rider;
  const successText =
    riderName === UNASSIGNED
      ? 'Delivery created, unassigned.'
      : `Delivery created and assigned to ${riderName}.`;

  let message: PanelMessage = null;
  if (attempted && errorList.length > 0) {
    const more =
      errorList.length > 1 ? ` ${errorList.length - 1} more to fix.` : '';
    message = { kind: 'error', text: `Not created. ${errorList[0]}${more}` };
  } else if (created === snapshot) {
    message = { kind: 'success', text: successText };
  }

  const riderChoices: Choice<string>[] = [
    ...RIDERS.map((rider) => ({
      value: rider.name,
      label: rider.name,
      disabled:
        !rider.available || (form.parcel === 'cargo' && rider.bike !== 'cargo'),
    })),
    { value: UNASSIGNED, label: UNASSIGNED },
  ];
  const riderReasons = [
    form.parcel === 'cargo' ? 'Cargo goes to a rider on a cargo bike.' : null,
    ...RIDERS.filter((rider) => !rider.available).map(
      (rider) => `${rider.name} is ${rider.state}.`,
    ),
  ].filter(Boolean);
  const selectedRider = RIDERS.find((rider) => rider.name === form.rider);

  const setParcel = (parcel: Parcel) => {
    const keepsRider = RIDERS.some(
      (rider) =>
        rider.name === form.rider && (parcel !== 'cargo' || rider.bike === 'cargo'),
    );
    set({ parcel, rider: keepsRider ? form.rider : UNASSIGNED });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length === 0) setCreated(snapshot);
  };

  return (
    <div className="dynamic min-h-screen bg-surface font-neutral text-on-surface">
      <ThemeProvider config={themeConfig} />

      <header className="bg-inverse-surface text-inverse-on-surface">
        <div className="flex h-14 items-center justify-between gap-3 px-3 lg:px-6">
          <p className="font-expressive text-title-large font-bold">Halde</p>
          <nav aria-label="Main" className="flex items-center gap-4">
            <p className="hidden font-expressive text-label-large sm:block">
              Tue 14 Apr 10:42
            </p>
            <SquareButton
              label="Back to the board"
              variant="outlined"
              size="small"
              inverse
            />
          </nav>
        </div>
      </header>

      <main className="px-3 pb-40 lg:px-6 lg:pb-6">
        <div className="flex flex-col gap-1 border-b-2 border-on-surface py-3 lg:flex-row lg:items-baseline lg:gap-4">
          <h1 className="text-headline-small text-on-surface">New delivery</h1>
          <p className="text-body-medium text-on-surface-variant">
            Eight boxes, in the order you ask them. The price follows.
          </p>
        </div>

        <form
          noValidate
          onSubmit={submit}
          className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_22rem] lg:items-start"
        >
          <div className="flex flex-col gap-3">
            <WaybillBox number={1} title="Customer">
              <ChoiceRow
                label="Customer"
                choices={CUSTOMER_CHOICES}
                value={form.customerKind}
                onChange={(customerKind) => set({ customerKind })}
              />
              {form.customerKind === 'account' ? (
                <Field
                  label="Account name"
                  name="accountName"
                  value={form.accountName}
                  onChange={(accountName) => set({ accountName })}
                  errorText={shown.accountName}
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Caller name"
                    name="callerName"
                    value={form.callerName}
                    onChange={(callerName) => set({ callerName })}
                    errorText={shown.callerName}
                  />
                  <Field
                    label="Caller phone"
                    name="callerPhone"
                    type="tel"
                    mono
                    value={form.callerPhone}
                    onChange={(callerPhone) => set({ callerPhone })}
                    errorText={shown.callerPhone}
                  />
                </div>
              )}
            </WaybillBox>

            <WaybillBox number={2} title="Pickup">
              <Field
                label="Pickup address"
                name="pickupAddress"
                value={form.pickupAddress}
                onChange={(pickupAddress) => set({ pickupAddress })}
                errorText={shown.pickupAddress}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Contact name"
                  name="pickupContact"
                  value={form.pickupContact}
                  onChange={(pickupContact) => set({ pickupContact })}
                  errorText={shown.pickupContact}
                />
                <Field
                  label="Ready from"
                  name="readyFrom"
                  mono
                  mask={maskTime}
                  value={form.readyFrom}
                  onChange={(readyFrom) => set({ readyFrom })}
                  errorText={shown.readyFrom}
                />
              </div>
            </WaybillBox>

            <WaybillBox number={3} title="Drop-off">
              <Field
                label="Drop-off address"
                name="dropAddress"
                value={form.dropAddress}
                onChange={(dropAddress) => set({ dropAddress })}
                errorText={shown.dropAddress}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Contact name"
                  name="dropContact"
                  value={form.dropContact}
                  onChange={(dropContact) => set({ dropContact })}
                  errorText={shown.dropContact}
                />
                <Field
                  label="Phone"
                  name="dropPhone"
                  type="tel"
                  mono
                  value={form.dropPhone}
                  onChange={(dropPhone) => set({ dropPhone })}
                  errorText={shown.dropPhone}
                />
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-label-large text-on-surface-variant">
                  Zone of the drop-off address
                </p>
                <ChoiceRow
                  label="Zone"
                  choices={ZONE_CHOICES}
                  value={form.zone}
                  onChange={(zone) => set({ zone })}
                />
              </div>
            </WaybillBox>

            <WaybillBox number={4} title="Parcel">
              <ChoiceRow
                label="Parcel"
                choices={PARCEL_CHOICES}
                value={form.parcel}
                onChange={setParcel}
              />
            </WaybillBox>
          </div>

          <div className="flex flex-col gap-3">
            <WaybillBox number={5} title="Service">
              <ChoiceRow
                label="Service"
                choices={SERVICE_CHOICES}
                value={form.service}
                onChange={(service) => set({ service })}
              />
            </WaybillBox>

            <WaybillBox number={6} title="Deliver by">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
                <div className="sm:w-40 sm:shrink-0">
                  <Field
                    label="Deliver by"
                    name="deliverBy"
                    mono
                    mask={maskTime}
                    value={deliverBy}
                    onChange={(value) => set({ deliverByEdit: value })}
                    errorText={shown.deliverBy}
                  />
                </div>
                <div className="flex flex-col items-start gap-2 sm:pt-3">
                  {form.deliverByEdit === null ? (
                    <Line>
                      {proposed
                        ? `Proposed from zone ${form.zone}, ${SERVICES[form.service].toLowerCase()}, ready from ${form.readyFrom}. Edit it if needed.`
                        : 'Set ready from to get a proposed time.'}
                    </Line>
                  ) : (
                    <>
                      <Line>
                        {proposed
                          ? `Edited. Proposed was ${proposed}.`
                          : 'Edited. No proposal: ready from is not a time.'}
                      </Line>
                      {proposed && (
                        <SquareButton
                          label={`Use ${proposed}`}
                          variant="outlined"
                          size="small"
                          onClick={() => set({ deliverByEdit: null })}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            </WaybillBox>

            <WaybillBox number={7} title="Note for the rider, optional">
              <Field
                label="Note for the rider, optional"
                name="note"
                multiline
                value={form.note}
                onChange={(note) => set({ note })}
              />
            </WaybillBox>

            <WaybillBox number={8} title="Rider">
              <ChoiceRow
                label="Rider"
                choices={riderChoices}
                value={form.rider}
                onChange={(rider) => set({ rider })}
              />
              <Line>
                {selectedRider
                  ? riderSummary(selectedRider)
                  : 'No rider. The delivery goes on the board unassigned.'}
              </Line>
              {riderReasons.length > 0 && <Line>{riderReasons.join(' ')}</Line>}
            </WaybillBox>
          </div>

          <PricePanel
            zone={form.zone}
            service={form.service}
            parcel={form.parcel}
            deliverBy={deliverBy}
            riderName={riderName}
            message={message}
          />
        </form>
      </main>
    </div>
  );
}

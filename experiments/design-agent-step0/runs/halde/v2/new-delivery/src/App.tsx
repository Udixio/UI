import { useState } from 'react';
import { Button, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { Box, Choice, ChoiceRow, Field, Row, cx } from './ui';
import {
  ACCOUNTS,
  CARGO_CENTS,
  EXPRESS_CENTS,
  EXPRESS_PICKUP_MINUTES,
  ONE_OFF,
  PARCELS,
  RIDERS,
  SERVICES,
  ZONES,
  computePrice,
  deliveryMinutes,
  formatEuro,
  isTime,
  maskTime,
  proposeDeliverBy,
  riderBlockedReason,
  toMinutes,
  type ParcelId,
  type ServiceId,
  type ZoneId,
} from './tariff';

interface Form {
  customer: string;
  oneOffName: string;
  oneOffPhone: string;
  pickupAddress: string;
  pickupContact: string;
  ready: string;
  dropAddress: string;
  dropContact: string;
  dropPhone: string;
  zone: ZoneId;
  parcel: ParcelId;
  service: ServiceId;
  deliverBy: string;
  deliverByEdited: boolean;
  note: string;
  rider: string | null;
}

/** The sample entry of the brief. */
const SAMPLE: Form = {
  customer: 'Corbel Print',
  oneOffName: '',
  oneOffPhone: '',
  pickupAddress: '14 Foundry Lane',
  pickupContact: 'Mara',
  ready: '10:50',
  dropAddress: 'Tannery Arts Centre, 40 Weir Street',
  dropContact: 'front desk',
  dropPhone: '[placeholder] phone',
  zone: 'B',
  parcel: 'box',
  service: 'express',
  deliverBy: '',
  deliverByEdited: false,
  note: 'Goods entrance at the back',
  rider: 'ines',
};

type Errors = Partial<Record<string, string>>;

function validate(form: Form, deliverBy: string): Errors {
  const errors: Errors = {};
  const empty = (key: string, value: string, name: string) => {
    if (!value.trim()) errors[key] = `Not created. ${name} is empty.`;
  };
  if (form.customer === ONE_OFF) {
    empty('oneOffName', form.oneOffName, 'Caller name');
    empty('oneOffPhone', form.oneOffPhone, 'Caller phone');
  }
  empty('pickupAddress', form.pickupAddress, 'Pickup address');
  empty('pickupContact', form.pickupContact, 'Pickup contact name');
  empty('ready', form.ready, 'Ready from');
  empty('dropAddress', form.dropAddress, 'Drop-off address');
  empty('dropContact', form.dropContact, 'Drop-off contact name');
  empty('dropPhone', form.dropPhone, 'Drop-off phone');
  empty('deliverBy', deliverBy, 'Deliver by');
  if (!errors.ready && !isTime(form.ready)) {
    errors.ready = 'Not created. Ready from is not a time. Write it as 10:50.';
  }
  if (!errors.deliverBy && !isTime(deliverBy)) {
    errors.deliverBy = 'Not created. Deliver by is not a time. Write it as 11:35.';
  }
  if (!errors.ready && !errors.deliverBy && toMinutes(deliverBy) <= toMinutes(form.ready)) {
    errors.deliverBy = 'Not created. Deliver by is not after ready from.';
  }
  return errors;
}

const FIELD_NAMES: Record<string, string> = {
  oneOffName: 'Caller name',
  oneOffPhone: 'Caller phone',
  pickupAddress: 'Pickup address',
  pickupContact: 'Pickup contact name',
  ready: 'Ready from',
  dropAddress: 'Drop-off address',
  dropContact: 'Drop-off contact name',
  dropPhone: 'Drop-off phone',
  deliverBy: 'Deliver by',
};

export default function App() {
  const [form, setForm] = useState<Form>(SAMPLE);
  const [errors, setErrors] = useState<Errors>({});
  const [created, setCreated] = useState<string | null>(null);
  const [riderReset, setRiderReset] = useState<string | null>(null);

  const proposed = proposeDeliverBy(form.ready, form.zone, form.service);
  const deliverBy = form.deliverByEdited ? form.deliverBy : proposed;
  const price = computePrice(form.zone, form.service, form.parcel);
  const zone = ZONES.find((z) => z.id === form.zone) ?? ZONES[0];
  const parcel = PARCELS.find((p) => p.id === form.parcel) ?? PARCELS[0];
  const service = SERVICES.find((s) => s.id === form.service) ?? SERVICES[0];
  const rider = RIDERS.find((r) => r.id === form.rider) ?? null;
  const minutes = deliveryMinutes(form.zone, form.service);
  const customerName = form.customer === ONE_OFF ? form.oneOffName.trim() || 'One-off caller' : form.customer;

  const patch = (next: Partial<Form>, field?: string) => {
    setForm((current) => ({ ...current, ...next }));
    setCreated(null);
    if (field) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const selectParcel = (next: ParcelId) => {
    const current = RIDERS.find((r) => r.id === form.rider);
    if (current && riderBlockedReason(current, next)) {
      patch({ parcel: next, rider: null });
      setRiderReset(`${current.name} is on a standard bike. The rider is unassigned.`);
    } else {
      patch({ parcel: next });
    }
  };

  const selectRider = (id: string | null) => {
    setRiderReset(null);
    patch({ rider: id });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validate(form, deliverBy);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setCreated(null);
      return;
    }
    setCreated(
      `Created. ${customerName}, zone ${zone.id}, ${service.label.toLowerCase()}, deliver by ${deliverBy}, ${formatEuro(price.totalCents)}, ${rider ? `rider ${rider.name}` : 'unassigned'}.`,
    );
  };

  const errorFields = Object.keys(errors).filter((key) => errors[key]);
  const statusLine =
    errorFields.length > 0
      ? `Not created. ${errorFields.length} ${errorFields.length === 1 ? 'field needs' : 'fields need'} a fix: ${errorFields
          .map((key) => FIELD_NAMES[key])
          .join(', ')}.`
      : (created ?? 'Fill the boxes in order. The price follows the zone and the service.');

  const sum =
    price.parts.length > 1
      ? `${price.parts.map((p) => formatEuro(p.cents)).join(' + ')} = ${formatEuro(price.totalCents)}`
      : `${formatEuro(price.totalCents)}, no supplement`;

  return (
    <div className="dynamic min-h-screen bg-surface font-neutral text-on-surface">
      <ThemeProvider config={themeConfig} />

      <header className="bg-inverse-surface text-inverse-on-surface">
        <div className="flex items-center justify-between gap-4 px-4 py-2 lg:px-6">
          <span className="font-expressive text-headline-small">Halde</span>
          <Button
            label="Back to the board"
            variant="outlined"
            size="small"
            shape="squared"
            shapeFeedback="none"
            stateColor="inverse-on-surface"
            className={{
              button: 'rounded-none border-inverse-on-surface shadow-none',
              label: 'text-inverse-on-surface',
              stateLayer: 'rounded-none',
            }}
          />
        </div>
      </header>

      <main className="px-4 py-3 lg:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-b-2 border-on-surface pb-2">
          <h1 className="font-expressive text-headline-medium">New delivery</h1>
          <p className="font-expressive text-body-large">Tue 14 Apr 10:42</p>
        </div>
        <p role="status" aria-live="polite" className="py-2 text-body-large font-medium">
          {statusLine}
        </p>

        <form noValidate onSubmit={submit} className="grid items-start gap-4 lg:grid-cols-12">
          <div className="grid gap-px border border-outline bg-outline sm:grid-cols-2 lg:col-span-9 lg:grid-cols-3">
            <Box n={1} title="Customer">
              <ChoiceRow label="Customer">
                {ACCOUNTS.map((name) => (
                  <Choice
                    key={name}
                    label={name}
                    selected={form.customer === name}
                    onSelect={() => patch({ customer: name })}
                  />
                ))}
                <Choice
                  label="One-off caller"
                  selected={form.customer === ONE_OFF}
                  onSelect={() => patch({ customer: ONE_OFF })}
                />
              </ChoiceRow>
              {form.customer === ONE_OFF && (
                <>
                  <Field
                    label="Caller name"
                    name="oneOffName"
                    value={form.oneOffName}
                    onChange={(v) => patch({ oneOffName: v }, 'oneOffName')}
                    error={errors.oneOffName}
                  />
                  <Field
                    label="Caller phone"
                    name="oneOffPhone"
                    mono
                    value={form.oneOffPhone}
                    onChange={(v) => patch({ oneOffPhone: v }, 'oneOffPhone')}
                    error={errors.oneOffPhone}
                  />
                </>
              )}
            </Box>

            <Box n={2} title="Pickup">
              <Field
                label="Pickup address"
                name="pickupAddress"
                value={form.pickupAddress}
                onChange={(v) => patch({ pickupAddress: v }, 'pickupAddress')}
                error={errors.pickupAddress}
              />
              <Field
                label="Contact name"
                name="pickupContact"
                value={form.pickupContact}
                onChange={(v) => patch({ pickupContact: v }, 'pickupContact')}
                error={errors.pickupContact}
              />
              <Field
                label="Ready from"
                name="ready"
                mono
                mask={maskTime}
                value={form.ready}
                onChange={(v) => patch({ ready: v }, 'ready')}
                error={errors.ready}
              />
            </Box>

            <Box n={3} title="Drop-off" className="sm:col-span-2 lg:col-span-1">
              <Field
                label="Drop-off address"
                name="dropAddress"
                value={form.dropAddress}
                onChange={(v) => patch({ dropAddress: v }, 'dropAddress')}
                error={errors.dropAddress}
              />
              <Field
                label="Contact name"
                name="dropContact"
                value={form.dropContact}
                onChange={(v) => patch({ dropContact: v }, 'dropContact')}
                error={errors.dropContact}
              />
              <Field
                label="Phone"
                name="dropPhone"
                mono
                value={form.dropPhone}
                onChange={(v) => patch({ dropPhone: v }, 'dropPhone')}
                error={errors.dropPhone}
              />
              <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
                <span className="text-body-medium text-on-surface-variant">Zone of the drop-off address</span>
                <ChoiceRow label="Zone">
                  {ZONES.map((z) => (
                    <Choice
                      key={z.id}
                      mono
                      label={`${z.id}  up to ${z.km} km`}
                      selected={form.zone === z.id}
                      onSelect={() => patch({ zone: z.id })}
                    />
                  ))}
                </ChoiceRow>
              </div>
            </Box>

            <Box n={4} title="Parcel">
              <ChoiceRow label="Parcel">
                {PARCELS.map((p) => (
                  <Choice
                    key={p.id}
                    label={p.label}
                    selected={form.parcel === p.id}
                    onSelect={() => selectParcel(p.id)}
                  />
                ))}
              </ChoiceRow>
              <p className="text-body-medium text-on-surface-variant">
                {form.parcel === 'cargo'
                  ? `Goes to a rider on a cargo bike. +${formatEuro(CARGO_CENTS)}, same delivery time.`
                  : `${parcel.detail}. No supplement.`}
              </p>
            </Box>

            <Box n={5} title="Service">
              <ChoiceRow label="Service">
                {SERVICES.map((s) => (
                  <Choice
                    key={s.id}
                    label={s.label}
                    selected={form.service === s.id}
                    onSelect={() => patch({ service: s.id })}
                  />
                ))}
              </ChoiceRow>
              <dl>
                <Row term="Delivered within">
                  <span className="font-expressive">{minutes} min</span>
                </Row>
                <Row term="Supplement">
                  <span className="font-expressive">
                    {form.service === 'express' ? `+${formatEuro(EXPRESS_CENTS)}` : formatEuro(0)}
                  </span>
                </Row>
              </dl>
              <p className="text-body-medium text-on-surface-variant">
                {form.service === 'express'
                  ? `Picked up within ${EXPRESS_PICKUP_MINUTES} min, delivery time halved.`
                  : 'Counted from the moment the parcel is ready.'}
              </p>
            </Box>

            <Box n={6} title="Deliver by">
              <Field
                label="Deliver by"
                name="deliverBy"
                mono
                mask={maskTime}
                value={deliverBy}
                onChange={(v) => patch({ deliverBy: v, deliverByEdited: true }, 'deliverBy')}
                error={errors.deliverBy}
              />
              <p className="text-body-medium text-on-surface-variant">
                {proposed
                  ? `Proposed ${proposed}: ready from ${form.ready} + ${minutes} min.`
                  : 'Proposed from ready from, the zone and the service.'}
              </p>
              {form.deliverByEdited && deliverBy !== proposed && proposed && (
                <div>
                  <Button
                    label="Use proposed"
                    variant="outlined"
                    size="small"
                    shape="squared"
                    shapeFeedback="none"
                    className={{ button: 'rounded-none shadow-none', stateLayer: 'rounded-none' }}
                    onClick={() => patch({ deliverByEdited: false, deliverBy: '' }, 'deliverBy')}
                  />
                </div>
              )}
            </Box>

            <Box n={7} title="Note for the rider" className="sm:col-span-2 lg:col-span-1">
              <Field
                label="Note"
                name="note"
                multiline
                supportingText="Optional"
                value={form.note}
                onChange={(v) => patch({ note: v })}
              />
            </Box>

            <Box n={8} title="Rider" className="sm:col-span-2 lg:col-span-2">
              <div role="group" aria-label="Rider">
                <div
                  aria-hidden="true"
                  className="hidden grid-cols-[9rem_1fr_6rem_4rem] gap-x-3 border-b-2 border-on-surface pb-1 text-label-medium uppercase sm:grid"
                >
                  <span>Rider</span>
                  <span>State</span>
                  <span>Bike</span>
                  <span className="text-right">Jobs</span>
                </div>
                <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 border-b border-outline-variant py-1.5 sm:grid-cols-[9rem_1fr_6rem_4rem]">
                  <Choice
                    label="Unassigned"
                    selected={form.rider === null}
                    onSelect={() => selectRider(null)}
                  />
                  <span className="text-body-medium text-on-surface-variant sm:col-span-3">
                    Leave it for the board.
                  </span>
                </div>
                {RIDERS.map((r) => {
                  const blocked = riderBlockedReason(r, form.parcel);
                  return (
                    <div
                      key={r.id}
                      className={cx(
                        'grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 border-b border-outline-variant py-1.5 sm:grid-cols-[9rem_1fr_6rem_4rem]',
                        blocked && 'text-on-surface-variant',
                      )}
                    >
                      <Choice
                        label={r.name}
                        selected={form.rider === r.id}
                        disabled={blocked !== null}
                        onSelect={() => selectRider(r.id)}
                      />
                      <span className="text-body-medium">
                        {r.stateLabel}
                        {blocked && r.state !== 'off' && r.state !== 'break' ? `. ${blocked}` : ''}
                      </span>
                      <span className="text-body-medium">{r.bike}</span>
                      <span className="text-right font-expressive text-body-large">
                        {r.jobs}
                        <span className="font-neutral text-body-medium sm:sr-only"> {r.jobs === 1 ? 'job' : 'jobs'}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
              {riderReset && <p className="text-body-medium font-medium">{riderReset}</p>}
            </Box>
          </div>

          <div className="flex flex-col gap-3 lg:sticky lg:top-3 lg:col-span-3">
            <section aria-labelledby="price-title" className="border border-outline bg-surface-container-lowest">
              <header className="border-b-2 border-on-surface px-3 py-1.5">
                <h2 id="price-title" className="text-title-medium">
                  Price
                </h2>
              </header>
              <div className="p-3">
                <p
                  className="font-expressive text-display-small"
                  aria-label={`Total ${formatEuro(price.totalCents)}`}
                >
                  {formatEuro(price.totalCents)}
                </p>
                <p className="font-expressive text-body-large">{sum}</p>
                <p className="pt-1 text-body-medium text-on-surface-variant">
                  Zone {zone.id}, {service.label.toLowerCase()}.
                </p>
              </div>
              <dl className="border-t border-outline px-3 pb-2 pt-1">
                <Row term="Zone">
                  <span className="font-expressive">
                    {zone.id}, {zone.km} km
                  </span>
                </Row>
                <Row term="Service">{service.label}</Row>
                <Row term="Parcel">{parcel.label}</Row>
                <Row term="Ready from">
                  <span className="font-expressive">{form.ready || '--:--'}</span>
                </Row>
                <Row term="Deliver by">
                  <span className="font-expressive">{deliverBy || '--:--'}</span>
                </Row>
                <Row term="Rider">{rider ? rider.name : 'Unassigned'}</Row>
              </dl>
            </section>
            <Button
              type="submit"
              label="Create delivery"
              variant="filled"
              size="medium"
              shape="squared"
              shapeFeedback="none"
              className={{
                button: 'w-full rounded-none shadow-none',
                stateLayer: 'rounded-none',
              }}
            />
          </div>
        </form>
      </main>
    </div>
  );
}

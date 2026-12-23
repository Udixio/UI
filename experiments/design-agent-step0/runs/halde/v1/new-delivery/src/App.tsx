import { Button, ThemeProvider } from '@udixio/ui-react';
import { useState } from 'react';
import themeConfig from '../theme.config';
import { ChoiceGroup } from './Choice';
import {
  BLANK_DELIVERY,
  droppedRiderReason,
  effectiveDeliverBy,
  effectiveRider,
  NO_RIDER,
  proposedDeliverBy,
  SAMPLE_DELIVERY,
  validate,
  type CustomerKind,
  type Delivery,
} from './delivery';
import { Field, SelectField } from './Field';
import { RIDERS, riderBlockedReason } from './riders';
import { Section } from './Section';
import { PriceBar, Slip } from './Slip';
import {
  BOX_UP_TO_KG,
  CARGO,
  EXPRESS,
  formatSupplement,
  type Parcel,
  type Service,
} from './tariff';
import { maskTime, parseTime } from './time';
import { ZoneTable } from './ZoneTable';

/** The sample moment of the brief: Tuesday 14 April, 10:42. */
const NOW = { label: 'Tue 14 Apr', time: '10:42' } as const;

const SQUARE_BUTTON = {
  shape: 'squared',
  shapeFeedback: 'none',
} as const;

const CUSTOMER_OPTIONS = [
  { value: 'account', label: 'Business account', detail: 'monthly invoice' },
  { value: 'oneoff', label: 'One-off caller', detail: 'name and phone' },
] as const;

const PARCEL_OPTIONS = [
  { value: 'envelope', label: 'Envelope', detail: 'documents' },
  { value: 'box', label: 'Box', detail: `up to ${BOX_UP_TO_KG} kg` },
  {
    value: 'cargo',
    label: 'Cargo',
    detail: `up to ${CARGO.upToKg} kg ${formatSupplement(CARGO.priceCents)}`,
  },
] as const;

const SERVICE_OPTIONS = [
  { value: 'standard', label: 'Standard', detail: 'tariff time' },
  {
    value: 'express',
    label: 'Express',
    detail: `${formatSupplement(EXPRESS.priceCents)} pickup in ${EXPRESS.pickupWithinMinutes} min`,
  },
] as const;

export default function App() {
  const [delivery, setDelivery] = useState<Delivery>(SAMPLE_DELIVERY);
  const [attempted, setAttempted] = useState(false);
  const [booked, setBooked] = useState(false);

  const errors = validate(delivery);
  const shown = attempted ? errors : {};
  const deliverBy = effectiveDeliverBy(delivery);
  const proposal = proposedDeliverBy(delivery);
  const riderValue = effectiveRider(delivery);
  const droppedReason = droppedRiderReason(delivery);

  const update = (patch: Partial<Delivery>) => {
    setDelivery((current) => ({ ...current, ...patch }));
    setBooked(false);
  };

  const book = () => {
    setAttempted(true);
    if (Object.keys(errors).length === 0) setBooked(true);
  };

  const reset = (next: Delivery) => {
    setDelivery(next);
    setAttempted(false);
    setBooked(false);
  };

  const deliverByHint = (() => {
    if (!proposal) return 'Proposed once the zone and ready time are set.';
    const typed = parseTime(deliverBy);
    const proposed = parseTime(proposal);
    if (delivery.deliverByOverride === null) return `Proposed ${proposal}, from the zone and the service.`;
    if (typed !== null && proposed !== null && typed < proposed) {
      return `Tighter than the tariff (${proposal}). Check a rider can make it.`;
    }
    return `Edited. Tariff time is ${proposal}.`;
  })();

  const riderOptions = [
    { value: NO_RIDER, label: 'Unassigned · leave it on the board' },
    ...RIDERS.map((rider) => ({
      value: rider.name,
      label: `${rider.name} · ${rider.state}${rider.openJobs > 0 ? `, ${rider.openJobs} open` : ''} · ${rider.bike} bike`,
      disabled: riderBlockedReason(rider, delivery.parcel) !== null,
    })),
  ];

  return (
    <div className="dynamic flex min-h-dvh flex-col bg-surface text-on-surface">
      <ThemeProvider config={themeConfig} />

      <header className="flex min-h-14 items-center justify-between gap-3 border-b-2 border-on-surface px-4 lg:px-6">
        <div className="flex items-baseline gap-3">
          <span className="text-headline-small uppercase">Halde</span>
          <span className="text-title-medium text-on-surface-variant">
            Dispatch desk
          </span>
        </div>
        <Button
          label="Back to board"
          href="#board"
          variant="outlined"
          size="small"
          className={{ button: 'rounded-none' }}
          onClick={(event) => event.preventDefault()}
          {...SQUARE_BUTTON}
        />
      </header>

      <main className="flex-1 px-4 py-4 lg:px-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h1 className="m-0 text-headline-medium">New delivery</h1>
            <p className="m-0 text-body-large text-on-surface-variant">
              Zone, parcel and service set the price. Nothing to type for it.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <p className="m-0 font-expressive text-title-medium">
              {NOW.label} · {NOW.time}
            </p>
            <Button
              label="Clear the form"
              variant="text"
              size="small"
              className={{ button: 'rounded-none' }}
              onClick={() => reset(BLANK_DELIVERY)}
              {...SQUARE_BUTTON}
            />
          </div>
        </div>

        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            book();
          }}
          className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_22rem]"
        >
          <div className="flex flex-col gap-4">
            <Section number="01" title="Customer">
              <ChoiceGroup<CustomerKind>
                legend="Who is calling"
                name="customerKind"
                value={delivery.customerKind}
                options={CUSTOMER_OPTIONS}
                onChange={(customerKind) => update({ customerKind })}
                columns="grid-cols-2"
              />
              {delivery.customerKind === 'account' ? (
                <Field
                  label="Account"
                  name="account"
                  value={delivery.account}
                  onChange={(account) => update({ account })}
                  error={shown.account}
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Name"
                    name="callerName"
                    value={delivery.callerName}
                    onChange={(callerName) => update({ callerName })}
                    error={shown.callerName}
                  />
                  <Field
                    label="Phone"
                    name="callerPhone"
                    type="tel"
                    figures
                    value={delivery.callerPhone}
                    onChange={(callerPhone) => update({ callerPhone })}
                    error={shown.callerPhone}
                  />
                </div>
              )}
            </Section>

            <Section
              number="02"
              title="Pickup"
              action={
                <Button
                  label={`Ready now ${NOW.time}`}
                  variant="text"
                  size="small"
                  className={{ button: 'rounded-none font-expressive' }}
                  onClick={() => update({ readyFrom: NOW.time })}
                  {...SQUARE_BUTTON}
                />
              }
            >
              <Field
                label="Pickup address"
                name="pickupAddress"
                autoComplete="street-address"
                value={delivery.pickupAddress}
                onChange={(pickupAddress) => update({ pickupAddress })}
                error={shown.pickupAddress}
              />
              <div className="grid gap-3 sm:grid-cols-[1fr_9rem] md:grid-cols-1 lg:grid-cols-[1fr_9rem]">
                <Field
                  label="Contact name"
                  name="pickupContact"
                  value={delivery.pickupContact}
                  onChange={(pickupContact) => update({ pickupContact })}
                  error={shown.pickupContact}
                />
                <Field
                  label="Ready from"
                  name="readyFrom"
                  figures
                  mask={maskTime}
                  value={delivery.readyFrom}
                  onChange={(readyFrom) => update({ readyFrom })}
                  error={shown.readyFrom}
                  hint="HH:MM"
                />
              </div>
            </Section>

            <Section number="03" title="Drop-off">
              <Field
                label="Drop-off address"
                name="dropAddress"
                autoComplete="street-address"
                value={delivery.dropAddress}
                onChange={(dropAddress) => update({ dropAddress })}
                error={shown.dropAddress}
              />
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                <Field
                  label="Contact name"
                  name="dropContact"
                  value={delivery.dropContact}
                  onChange={(dropContact) => update({ dropContact })}
                  error={shown.dropContact}
                />
                <Field
                  label="Phone"
                  name="dropPhone"
                  type="tel"
                  figures
                  value={delivery.dropPhone}
                  onChange={(dropPhone) => update({ dropPhone })}
                  error={shown.dropPhone}
                />
              </div>
            </Section>
          </div>

          <div className="flex flex-col gap-4">
            <Section number="04" title="Zone and service">
              <ZoneTable
                value={delivery.zone}
                service={delivery.service}
                onChange={(zone) => update({ zone })}
                error={shown.zone}
              />
              <ChoiceGroup<Service>
                legend="Service"
                name="service"
                value={delivery.service}
                options={SERVICE_OPTIONS}
                onChange={(service) => update({ service })}
                columns="grid-cols-2"
              />
            </Section>

            <Section number="05" title="Parcel and time">
              <ChoiceGroup<Parcel>
                legend="Parcel"
                name="parcel"
                value={delivery.parcel}
                options={PARCEL_OPTIONS}
                onChange={(parcel) => update({ parcel })}
                error={shown.parcel}
                columns="grid-cols-3"
              />
              <div className="grid grid-cols-[9rem_1fr] items-start gap-3">
                <Field
                  label="Deliver by"
                  name="deliverBy"
                  figures
                  mask={maskTime}
                  value={deliverBy}
                  onChange={(value) => update({ deliverByOverride: value })}
                  error={shown.deliverBy}
                />
                <div className="flex min-h-12 flex-col items-start justify-center gap-1">
                  <p className="m-0 text-body-small text-on-surface-variant">
                    {deliverByHint}
                  </p>
                  {proposal && delivery.deliverByOverride !== null && (
                    <Button
                      label={`Use ${proposal}`}
                      variant="text"
                      size="xSmall"
                      className={{ button: 'rounded-none font-expressive' }}
                      onClick={() => update({ deliverByOverride: null })}
                      {...SQUARE_BUTTON}
                    />
                  )}
                </div>
              </div>
            </Section>

            <Section number="06" title="Rider and note">
              <SelectField
                label="Rider (optional)"
                name="rider"
                value={riderValue}
                onChange={(rider) => update({ rider })}
                options={riderOptions}
                hint={
                  droppedReason
                    ? `${droppedReason} Rider cleared.`
                    : 'Assign now, or leave it unassigned.'
                }
              />
              <Field
                label="Note for the rider (optional)"
                name="note"
                multiline
                value={delivery.note}
                onChange={(note) => update({ note })}
              />
            </Section>
          </div>

          <Slip
            delivery={delivery}
            errors={errors}
            attempted={attempted}
            booked={booked}
            onBook={book}
            onReset={() => reset(BLANK_DELIVERY)}
          />
        </form>
      </main>

      <PriceBar
        delivery={delivery}
        errors={errors}
        attempted={attempted}
        booked={booked}
        onBook={book}
        onReset={() => reset(BLANK_DELIVERY)}
      />
    </div>
  );
}

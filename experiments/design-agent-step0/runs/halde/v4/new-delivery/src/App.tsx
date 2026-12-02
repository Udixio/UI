import { useState, type FormEvent } from 'react';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { Box } from './components/Box';
import { ChoiceRow, type Choice } from './components/ChoiceRow';
import { Field } from './components/Field';
import { Header } from './components/Header';
import { PriceBox } from './components/PriceBox';
import { deliverBy, fieldId, SAMPLE_ENTRY, validate, type CustomerKind, type DeliveryForm, type FieldKey } from './form';
import { canTake, RIDERS, riderName, type Assignment } from './riders';
import {
  deliveryMinutes,
  EXPRESS_PICKUP_MINUTES,
  PARCELS,
  proposedDeliverBy,
  SERVICES,
  ZONES,
  type ParcelId,
  type ServiceId,
  type ZoneId,
} from './tariff';
import { Button } from '@udixio/ui-react';
import { maskTime } from './time';

const CUSTOMER_CHOICES: Choice<CustomerKind>[] = [
  { value: 'account', label: 'Business account' },
  { value: 'oneoff', label: 'One-off caller' },
];

const ZONE_CHOICES: Choice<ZoneId>[] = (Object.keys(ZONES) as ZoneId[]).map((zone) => ({
  value: zone,
  label: `Zone ${zone}, ${ZONES[zone].km} km`,
}));

const PARCEL_CHOICES: Choice<ParcelId>[] = (Object.keys(PARCELS) as ParcelId[]).map((parcel) => ({
  value: parcel,
  label: PARCELS[parcel].label,
}));

const SERVICE_CHOICES: Choice<ServiceId>[] = (Object.keys(SERVICES) as ServiceId[]).map((service) => ({
  value: service,
  label: SERVICES[service].label,
}));

export default function App() {
  const [form, setForm] = useState<DeliveryForm>(SAMPLE_ENTRY);
  const [submitted, setSubmitted] = useState(false);
  const [created, setCreated] = useState('');

  const update = <K extends keyof DeliveryForm>(key: K, value: DeliveryForm[K]) => {
    setCreated('');
    setForm((current) => ({ ...current, [key]: value }));
  };

  const errors = submitted ? validate(form) : {};
  const errorFor = (key: FieldKey) => errors[key];
  const failure = Object.values(validate(form))[0];
  const message = submitted && failure ? `Not created. ${failure}` : '';

  const cargo = form.parcel === 'cargo';
  const proposed = proposedDeliverBy(form.readyFrom, form.zone, form.service);
  const riderChoices: Choice<Assignment>[] = [
    ...RIDERS.map((rider) => ({ value: rider.id, label: rider.name, disabled: !canTake(rider, cargo) })),
    { value: 'unassigned' as const, label: 'Unassigned' },
  ];

  const chooseParcel = (parcel: ParcelId) => {
    setCreated('');
    setForm((current) => {
      const rider = RIDERS.find((candidate) => candidate.id === current.rider);
      const keepsRider = !rider || canTake(rider, parcel === 'cargo');
      return { ...current, parcel, rider: keepsRider ? current.rider : 'unassigned' };
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validate(form);
    const first = Object.keys(found)[0] as FieldKey | undefined;
    setSubmitted(true);
    if (first) {
      setCreated('');
      document.getElementById(fieldId(first))?.focus();
      return;
    }
    const name = riderName(form.rider);
    setCreated(name ? `Delivery created and assigned to ${name}.` : 'Delivery created. Unassigned.');
    setSubmitted(false);
  };

  return (
    <div className="dynamic min-h-screen bg-surface pb-32 font-neutral text-body-medium text-on-surface lg:pb-6">
      <ThemeProvider config={themeConfig} />
      <Header />
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b-2 border-on-surface px-4 py-2 lg:px-6">
        <h1 className="font-expressive text-headline-small">New delivery</h1>
        <p className="text-body-medium">Fill the boxes in order. The price follows.</p>
        <p role="status" className="text-title-small empty:hidden">
          {created}
        </p>
      </div>

      <form noValidate onSubmit={submit} className="grid gap-3 px-4 pt-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-6">
        <div className="grid items-start gap-3 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Box number={1} title="Customer">
              <ChoiceRow label="Customer" choices={CUSTOMER_CHOICES} value={form.customerKind} onChange={(value) => update('customerKind', value)} />
              {form.customerKind === 'account' ? (
                <Field id={fieldId('account')} label="Account name" value={form.account} onChange={(value) => update('account', value)} error={errorFor('account')} />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field id={fieldId('callerName')} label="Caller name" value={form.callerName} onChange={(value) => update('callerName', value)} error={errorFor('callerName')} />
                  <Field id={fieldId('callerPhone')} label="Caller phone" figure value={form.callerPhone} onChange={(value) => update('callerPhone', value)} error={errorFor('callerPhone')} />
                </div>
              )}
            </Box>

            <Box number={2} title="Pickup">
              <Field id={fieldId('pickupAddress')} label="Pickup address" value={form.pickupAddress} onChange={(value) => update('pickupAddress', value)} error={errorFor('pickupAddress')} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={fieldId('pickupContact')} label="Contact name" value={form.pickupContact} onChange={(value) => update('pickupContact', value)} error={errorFor('pickupContact')} />
                <Field id={fieldId('readyFrom')} label="Ready from" figure mask={maskTime} value={form.readyFrom} onChange={(value) => update('readyFrom', value)} error={errorFor('readyFrom')} />
              </div>
            </Box>

            <Box number={3} title="Drop-off">
              <Field id={fieldId('dropAddress')} label="Drop-off address" value={form.dropAddress} onChange={(value) => update('dropAddress', value)} error={errorFor('dropAddress')} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={fieldId('dropContact')} label="Contact name" value={form.dropContact} onChange={(value) => update('dropContact', value)} error={errorFor('dropContact')} />
                <Field id={fieldId('dropPhone')} label="Phone" figure value={form.dropPhone} onChange={(value) => update('dropPhone', value)} error={errorFor('dropPhone')} />
              </div>
              <p className="text-title-small">Zone of the drop-off address, by distance from the centre</p>
              <ChoiceRow label="Zone" figures choices={ZONE_CHOICES} value={form.zone} onChange={(value) => update('zone', value)} />
            </Box>

            <Box number={4} title="Parcel">
              <ChoiceRow label="Parcel" choices={PARCEL_CHOICES} value={form.parcel} onChange={chooseParcel} />
              {cargo && <p className="text-body-medium">Cargo: load over 10 kg, on a cargo bike, same delivery time. +€5.00.</p>}
            </Box>
          </div>

          <div className="flex flex-col gap-3">
            <Box number={5} title="Service">
              <ChoiceRow label="Service" choices={SERVICE_CHOICES} value={form.service} onChange={(value) => update('service', value)} />
              <p className="text-body-medium">
                {form.service === 'express'
                  ? `Express: picked up within ${EXPRESS_PICKUP_MINUTES} min, delivery time halved. +€4.00.`
                  : `Zone ${form.zone}, standard: delivered within ${deliveryMinutes(form.zone, 'standard')} min.`}
              </p>
            </Box>

            <Box number={6} title="Deliver by">
              <div className="grid items-start gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <Field id={fieldId('deliverBy')} label="Deliver by" figure mask={maskTime} value={deliverBy(form)} onChange={(value) => update('deliverByOverride', value)} error={errorFor('deliverBy')} />
                <div className="flex flex-col items-start gap-2">
                  <p className="text-body-medium">
                    {proposed
                      ? `Proposed ${proposed}: zone ${form.zone}, ${SERVICES[form.service].label.toLowerCase()}, ready from ${form.readyFrom}. Edit it if the customer asks for another time.`
                      : 'Nothing proposed. Ready from is not a time.'}
                  </p>
                  {form.deliverByOverride !== null && form.deliverByOverride !== proposed && proposed && (
                    <Button
                      label={`Use ${proposed}`}
                      variant="outlined"
                      shape="squared"
                      shapeFeedback="none"
                      size="small"
                      onClick={() => update('deliverByOverride', null)}
                      className={{ button: 'rounded-none', stateLayer: 'rounded-none', touchTarget: 'rounded-none' }}
                    />
                  )}
                </div>
              </div>
            </Box>

            <Box number={7} title="Note for the rider">
              <Field id={fieldId('note')} label="Note for the rider, optional" multiline value={form.note} onChange={(value) => update('note', value)} />
            </Box>

            <Box number={8} title="Rider">
              <ChoiceRow label="Rider" choices={riderChoices} value={form.rider} onChange={(value) => update('rider', value)} />
              <div className="flex flex-col gap-1 text-body-medium">
                {cargo && <p>Cargo goes to a rider on a cargo bike.</p>}
                <p>
                  {RIDERS.filter((rider) => rider.unavailable)
                    .map((rider) => `${rider.name} is ${rider.unavailable}.`)
                    .join(' ')}
                </p>
                <p>
                  Open jobs:{' '}
                  {RIDERS.filter((rider) => !rider.unavailable).map((rider, index) => (
                    <span key={rider.id}>
                      {index > 0 && ', '}
                      {rider.name} <span className="font-expressive">{rider.openJobs}</span>
                    </span>
                  ))}
                  .
                </p>
              </div>
            </Box>
          </div>
        </div>

        <PriceBox zone={form.zone} service={form.service} parcel={form.parcel} message={message} />
      </form>
    </div>
  );
}

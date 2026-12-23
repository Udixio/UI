import { Button } from '@udixio/ui-react';
import {
  effectiveDeliverBy,
  effectiveRider,
  FIELD_LABELS,
  NO_RIDER,
  priceOf,
  type Delivery,
  type FieldErrors,
  type FieldKey,
} from './delivery';
import { findRider } from './riders';
import { formatPrice, formatSupplement, pickupDeadline } from './tariff';

const SQUARE = { button: 'rounded-none' } as const;

export type SlipActions = {
  booked: boolean;
  onBook: () => void;
  onReset: () => void;
};

function parcelLabel(delivery: Delivery): string | null {
  switch (delivery.parcel) {
    case 'envelope':
      return 'Envelope';
    case 'box':
      return 'Box up to 10 kg';
    case 'cargo':
      return 'Cargo up to 80 kg';
    default:
      return null;
  }
}

function customerLabel(delivery: Delivery): string {
  if (delivery.customerKind === 'account') return delivery.account.trim();
  return [delivery.callerName.trim(), delivery.callerPhone.trim()]
    .filter(Boolean)
    .join(' · ');
}

const Missing = () => (
  <span className="text-on-surface-variant">
    —<span className="sr-only"> not set</span>
  </span>
);

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.25rem_1fr] gap-2 border-b border-outline-variant py-1.5 last:border-b-0">
      <dt className="pt-0.5 text-label-medium uppercase text-on-surface-variant">
        {term}
      </dt>
      <dd className="m-0 min-w-0 text-body-medium">{children}</dd>
    </div>
  );
}

function Status({
  attempted,
  booked,
  errors,
}: {
  attempted: boolean;
  booked: boolean;
  errors: FieldErrors;
}) {
  const missing = Object.keys(errors) as FieldKey[];
  return (
    <div aria-live="polite" role="status" className="text-body-medium">
      {booked && (
        <p className="m-0 border border-on-surface bg-surface-container-high p-2">
          Entered. <span className="font-expressive">[placeholder] job number</span>
        </p>
      )}
      {!booked && attempted && missing.length > 0 && (
        <p className="m-0 border border-error p-2 text-error">
          {missing.length} to fix:{' '}
          {missing.map((key) => FIELD_LABELS[key]).join(', ')}.
        </p>
      )}
    </div>
  );
}

export function ExpressTag() {
  return (
    <span className="bg-tertiary px-1.5 py-0.5 font-expressive text-label-medium uppercase text-on-tertiary">
      Express
    </span>
  );
}

/** Whole slip, for wide screens: what will be entered, its price, the action. */
export function Slip({
  delivery,
  errors,
  attempted,
  booked,
  onBook,
  onReset,
}: { delivery: Delivery; errors: FieldErrors; attempted: boolean } & SlipActions) {
  const deliverBy = effectiveDeliverBy(delivery);
  const riderName = effectiveRider(delivery);
  const rider = findRider(riderName);
  const customer = customerLabel(delivery);
  const parcel = parcelLabel(delivery);

  return (
    <aside
      aria-label="Delivery slip"
      className="hidden border border-on-surface bg-surface xl:sticky xl:top-4 xl:block"
    >
      <header className="flex min-h-10 items-center justify-between gap-3 border-b border-on-surface bg-surface-container-high px-3">
        <h2 className="text-title-medium uppercase">Delivery slip</h2>
        <span className="font-expressive text-label-medium">
          [placeholder] job no.
        </span>
      </header>
      <div className="p-3">
        <dl className="m-0">
          <Row term="Customer">{customer || <Missing />}</Row>
          <Row term="From">
            {delivery.pickupAddress.trim() || <Missing />}
            <span className="block font-expressive text-body-small">
              ready {delivery.readyFrom || '--:--'}
              {delivery.service === 'express' && pickupDeadline(delivery.readyFrom)
                ? `, pickup by ${pickupDeadline(delivery.readyFrom)}`
                : ''}
            </span>
          </Row>
          <Row term="To">
            {delivery.dropAddress.trim() || <Missing />}
            <span className="block font-expressive text-body-small">
              {delivery.zone ? `zone ${delivery.zone}` : 'zone --'}
            </span>
          </Row>
          <Row term="Parcel">{parcel ?? <Missing />}</Row>
          <Row term="Service">
            {delivery.service === 'express' ? <ExpressTag /> : 'Standard'}
          </Row>
          <Row term="Deliver by">
            {deliverBy ? (
              <span className="font-expressive text-title-large">{deliverBy}</span>
            ) : (
              <Missing />
            )}
          </Row>
          <Row term="Rider">
            {rider ? rider.name : riderName === NO_RIDER ? 'Unassigned' : <Missing />}
          </Row>
        </dl>

        <div className="mt-3 border-t-2 border-on-surface pt-2">
          <PriceLines delivery={delivery} />
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <Status attempted={attempted} booked={booked} errors={errors} />
          {booked ? (
            <Button
              label="Enter another delivery"
              variant="filled"
              size="medium"
              shape="squared"
              shapeFeedback="none"
              className={{ button: 'w-full rounded-none' }}
              onClick={onReset}
            />
          ) : (
            <Button
              label="Enter delivery"
              type="submit"
              variant="filled"
              size="medium"
              shape="squared"
              shapeFeedback="none"
              className={{ button: 'w-full rounded-none' }}
            />
          )}
        </div>
      </div>
    </aside>
  );
}

/** The price, line by line, figures aligned on the right. */
export function PriceLines({ delivery }: { delivery: Delivery }) {
  const price = priceOf(delivery);
  return (
    <div>
      <p className="m-0 text-label-medium uppercase text-on-surface-variant">
        Price
      </p>
      {price ? (
        <ul className="m-0 list-none p-0 font-expressive text-body-large">
          {price.lines.map((line) => (
            <li
              key={line.id}
              className="flex justify-between gap-3 border-b border-outline-variant py-1"
            >
              <span>{line.label}</span>
              <span>
                {line.isSupplement
                  ? formatSupplement(line.cents)
                  : formatPrice(line.cents)}
              </span>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 pt-1 text-headline-medium">
            <span className="text-title-medium uppercase">Total</span>
            <span aria-label={`Total ${formatPrice(price.totalCents)}`}>
              {formatPrice(price.totalCents)}
            </span>
          </li>
        </ul>
      ) : (
        <p className="m-0 py-2 text-body-medium text-on-surface-variant">
          Pick a zone to price the delivery.
        </p>
      )}
    </div>
  );
}

/** Narrow screens: the price and the action stay under the thumb. */
export function PriceBar({
  delivery,
  errors,
  attempted,
  booked,
  onBook,
  onReset,
}: { delivery: Delivery; errors: FieldErrors; attempted: boolean } & SlipActions) {
  const price = priceOf(delivery);
  const deliverBy = effectiveDeliverBy(delivery);
  const rider = findRider(effectiveRider(delivery));
  return (
    <div className="sticky bottom-0 z-10 border-t-2 border-on-surface bg-surface px-4 py-2 lg:px-6 xl:hidden">
      <Status attempted={attempted} booked={booked} errors={errors} />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 font-expressive">
          <p className="m-0 text-headline-medium leading-none">
            {price ? formatPrice(price.totalCents) : '€--.--'}
          </p>
          <p className="m-0 truncate text-label-large">
            {price
              ? price.lines
                  .map((line) =>
                    line.id === 'zone'
                      ? `Zone ${delivery.zone} ${formatPrice(line.cents)}`
                      : `${line.label} ${formatSupplement(line.cents)}`,
                  )
                  .join(' ')
              : 'Pick a zone'}
          </p>
          <p className="m-0 truncate text-label-large">
            by {deliverBy || '--:--'} · {rider ? rider.name : 'unassigned'}
          </p>
        </div>
        <Button
          label={booked ? 'Enter another' : 'Enter delivery'}
          variant="filled"
          size="medium"
          shape="squared"
          shapeFeedback="none"
          className={SQUARE}
          onClick={booked ? onReset : onBook}
        />
      </div>
    </div>
  );
}

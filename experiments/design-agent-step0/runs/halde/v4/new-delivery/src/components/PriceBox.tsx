import { Button } from '@udixio/ui-react';
import { deliveryMinutes, formatMoney, price, SERVICES, EXPRESS_PICKUP_MINUTES, type ParcelId, type ServiceId, type ZoneId } from '../tariff';

/**
 * The price, read-only: never a field. A box in a third column at 1440 px,
 * a bar fixed at the bottom at 390 px.
 */
export function PriceBox({
  zone,
  service,
  parcel,
  message,
}: {
  zone: ZoneId;
  service: ServiceId;
  parcel: ParcelId;
  /** The failure line of a refused submit, empty otherwise. */
  message: string;
}) {
  const { totalCents, sum } = price(zone, service, parcel);
  const minutes = deliveryMinutes(zone, service);
  const serviceLine =
    service === 'express'
      ? `Zone ${zone}, express: picked up within ${EXPRESS_PICKUP_MINUTES} min, delivered within ${minutes} min.`
      : `Zone ${zone}, ${SERVICES[service].label.toLowerCase()}: delivered within ${minutes} min.`;

  return (
    <aside
      aria-label="Price"
      className="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t-2 border-on-surface bg-surface-container-lowest p-3 lg:sticky lg:top-4 lg:self-start lg:border-2 lg:p-4"
    >
      <p role="alert" className="text-body-medium empty:hidden">
        {message}
      </p>
      <div className="flex items-end justify-between gap-3 lg:flex-col lg:items-stretch lg:gap-4">
        <div className="flex flex-col gap-1">
          <p className="hidden text-title-small lg:block">Price</p>
          <p aria-live="polite" className="font-expressive text-headline-medium lg:text-display-small">
            {formatMoney(totalCents)}
          </p>
          <p className="font-expressive text-body-small lg:text-body-medium">{sum}</p>
          <p className="hidden text-body-medium lg:block">{serviceLine}</p>
        </div>
        <Button
          type="submit"
          label="Create delivery"
          variant="filled"
          shape="squared"
          shapeFeedback="none"
          className={{ button: 'rounded-none', stateLayer: 'rounded-none', touchTarget: 'rounded-none' }}
        />
      </div>
    </aside>
  );
}

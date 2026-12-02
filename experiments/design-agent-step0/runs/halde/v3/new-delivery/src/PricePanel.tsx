import {
  deliveryMinutes,
  formatPrice,
  PARCELS,
  priceLines,
  SERVICES,
  sumText,
  totalCents,
  ZONES,
  type Parcel,
  type Service,
  type Zone,
} from './tariff';
import { SquareButton } from './ui';

export type PanelMessage = { kind: 'error' | 'success'; text: string } | null;

function Row({
  term,
  mono,
  children,
}: {
  term: string;
  mono?: boolean;
  children: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-outline-variant py-1.5">
      <dt className="text-body-medium text-on-surface-variant">{term}</dt>
      <dd
        className={
          mono
            ? 'font-expressive text-body-medium text-on-surface'
            : 'text-body-medium text-on-surface'
        }
      >
        {children}
      </dd>
    </div>
  );
}

/**
 * The price box: read-only, never a field. A bar fixed at the bottom of the
 * screen on a phone, a sticky column on a desktop.
 */
export function PricePanel({
  zone,
  service,
  parcel,
  deliverBy,
  riderName,
  message,
}: {
  zone: Zone;
  service: Service;
  parcel: Parcel;
  deliverBy: string;
  riderName: string;
  message: PanelMessage;
}) {
  const lines = priceLines(zone, service, parcel);
  const total = formatPrice(totalCents(lines));

  return (
    <aside
      aria-label="Price"
      className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-on-surface bg-surface-container-lowest p-3 lg:sticky lg:top-4 lg:self-start lg:border-2 lg:p-4"
    >
      <div className="flex items-center justify-between gap-3 lg:block">
        <div className="min-w-0">
          <p className="hidden text-title-small text-on-surface lg:block">
            Price
          </p>
          <p
            aria-live="polite"
            className="font-expressive text-headline-medium text-on-surface lg:text-display-small"
          >
            {total}
          </p>
          <p className="font-expressive text-label-large text-on-surface-variant lg:text-body-medium">
            {sumText(lines)}
          </p>
          <p className="text-body-medium text-on-surface-variant">
            Zone {zone}, {SERVICES[service].toLowerCase()}.
          </p>
        </div>
        <div className="shrink-0 lg:mt-3">
          <SquareButton
            label="Create delivery"
            variant="filled"
            size="medium"
            type="submit"
            className="lg:w-full"
          />
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={
            message.kind === 'error'
              ? 'mt-2 border-t border-on-surface pt-2 text-body-medium font-bold text-on-surface'
              : 'mt-2 border-t border-on-surface pt-2 text-body-medium text-on-surface'
          }
        >
          {message.text}
        </p>
      )}

      <dl className="mt-3 hidden border-b border-outline-variant lg:block">
        <Row term="Zone" mono>
          {zone}
        </Row>
        <Row term="Distance, up to" mono>
          {`${ZONES[zone].distanceKm} km`}
        </Row>
        <Row term="Service">{SERVICES[service]}</Row>
        <Row term="Parcel">{PARCELS[parcel]}</Row>
        <Row term="Delivered within" mono>
          {`${deliveryMinutes(zone, service)} min`}
        </Row>
        <Row term="Deliver by" mono>
          {deliverBy || 'not set'}
        </Row>
        <Row term="Rider">{riderName}</Row>
      </dl>
    </aside>
  );
}

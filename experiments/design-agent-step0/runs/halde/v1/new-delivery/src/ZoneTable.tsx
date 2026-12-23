import { useId } from 'react';
import { ErrorLine } from './Choice';
import {
  deliveryMinutes,
  formatPrice,
  ZONES,
  type Service,
  type ZoneId,
} from './tariff';

const COLUMNS = 'grid-cols-[2.25rem_1fr_1fr_4.5rem]';

type ZoneTableProps = {
  value: ZoneId | '';
  service: Service;
  onChange: (zone: ZoneId) => void;
  error?: string;
};

/** The tariff as a timetable: one row per zone, the chosen row inverted. */
export function ZoneTable({ value, service, onChange, error }: ZoneTableProps) {
  const errorId = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 p-0 text-label-large text-on-surface-variant">
        Zone of the drop-off address
      </legend>
      <div className="grid gap-px border border-on-surface bg-on-surface">
        <div
          aria-hidden="true"
          className={`grid ${COLUMNS} bg-surface-container-high px-3 py-1 text-label-medium text-on-surface-variant`}
        >
          <span>Zone</span>
          <span>Up to</span>
          <span>{service === 'express' ? 'Express within' : 'Within'}</span>
          <span className="text-right">Price</span>
        </div>
        {ZONES.map((zone) => (
          <label
            key={zone.id}
            className="flex cursor-pointer bg-surface text-on-surface not-has-[:checked]:hover:bg-surface-container-high has-[:checked]:bg-inverse-surface has-[:checked]:text-inverse-on-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-current"
          >
            <input
              type="radio"
              className="sr-only"
              name="zone"
              value={zone.id}
              checked={value === zone.id}
              onChange={() => onChange(zone.id)}
              aria-describedby={error ? errorId : undefined}
            />
            <span
              className={`grid min-h-12 w-full ${COLUMNS} items-center px-3 font-expressive text-body-large`}
            >
              <span className="font-bold">{zone.id}</span>
              <span>{zone.upToKm} km</span>
              <span>{deliveryMinutes(zone, service)} min</span>
              <span className="text-right">{formatPrice(zone.priceCents)}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1 text-body-small text-on-surface-variant">
        The time counts from the moment the parcel is ready for pickup.
      </p>
      {error && <ErrorLine id={errorId}>{error}</ErrorLine>}
    </fieldset>
  );
}

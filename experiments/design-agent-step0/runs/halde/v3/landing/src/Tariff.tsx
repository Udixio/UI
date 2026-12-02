import { supplements, zones } from './data';

const headCell =
  'border-b-2 border-on-surface px-2 py-2 text-left align-bottom text-label-medium font-medium uppercase first:pl-0 last:pr-0';
const bodyCell = 'border-b border-outline-variant px-2 py-3 align-baseline first:pl-0 last:pr-0';
const priceHead = headCell + ' text-right';
const priceCell = bodyCell + ' text-right font-expressive text-headline-medium whitespace-nowrap';

export function Tariff() {
  return (
    <section aria-labelledby="tariff-title">
      <h2 id="tariff-title" className="text-title-large">
        Tariff
      </h2>
      <p className="mt-1 text-body-medium text-on-surface-variant">
        The zone is that of the drop-off address. The delivery time counts from the moment the parcel is ready for
        pickup.
      </p>

      <table className="mt-3 w-full border-collapse">
        <caption className="sr-only">Standard delivery by zone</caption>
        <thead>
          <tr>
            <th scope="col" className={headCell}>
              Zone
            </th>
            <th scope="col" className={headCell}>
              Distance from the centre
            </th>
            <th scope="col" className={headCell}>
              Standard, delivered within
            </th>
            <th scope="col" className={priceHead}>
              Price
            </th>
          </tr>
        </thead>
        <tbody>
          {zones.map((zone) => (
            <tr key={zone.letter}>
              <th scope="row" className={bodyCell + ' text-left font-expressive text-title-large'}>
                <span className="sr-only">Zone </span>
                {zone.letter}
              </th>
              <td className={bodyCell + ' text-body-large'}>{zone.distance}</td>
              <td className={bodyCell + ' font-expressive text-body-large'}>{zone.standard}</td>
              <td className={priceCell}>{zone.price}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table className="mt-6 w-full border-collapse">
        <caption className="sr-only">Supplements</caption>
        <thead>
          <tr>
            <th scope="col" className={headCell}>
              Supplement
            </th>
            <th scope="col" className={headCell}>
              Meaning
            </th>
            <th scope="col" className={priceHead}>
              Price
            </th>
          </tr>
        </thead>
        <tbody>
          {supplements.map((supplement) => (
            <tr key={supplement.name}>
              <th scope="row" className={bodyCell + ' text-left text-title-large'}>
                {supplement.name}
              </th>
              <td className={bodyCell + ' text-body-large'}>{supplement.meaning}</td>
              <td className={priceCell}>{supplement.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

import { Button, ThemeProvider } from '@udixio/ui-react';
import type { ReactNode } from 'react';
import themeConfig from '../theme.config';

type Zone = { zone: string; km: string; minutes: string; price: string };
type Supplement = { name: string; meaning: string; price: string };
type Load = { name: string; detail: string; weight: string | null };
type OpeningHours = { days: string; times: string };

const zones: Zone[] = [
  { zone: 'A', km: '3 km', minutes: '60 min', price: '€6.50' },
  { zone: 'B', km: '7 km', minutes: '90 min', price: '€9.00' },
  { zone: 'C', km: '12 km', minutes: '120 min', price: '€13.50' },
];

const supplements: Supplement[] = [
  {
    name: 'Express',
    meaning: 'Picked up within 15 min, delivery time halved.',
    price: '+€4.00',
  },
  {
    name: 'Cargo',
    meaning:
      'Load over 10 kg, up to 80 kg, on a cargo bike. Same delivery time.',
    price: '+€5.00',
  },
];

const loads: Load[] = [
  { name: 'Envelopes and documents', detail: 'Envelope', weight: null },
  { name: 'Boxes', detail: 'Box', weight: 'up to 10 kg' },
  { name: 'Cargo-bike loads', detail: 'Cargo bike', weight: 'up to 80 kg' },
];

const hours: OpeningHours[] = [
  { days: 'Monday to Friday', times: '07:30 to 19:00' },
  { days: 'Saturday', times: '09:00 to 14:00' },
];

const squared = { button: 'rounded-none', stateLayer: 'rounded-none' };

/** A visible stand-in for a fact the brief does not give. */
function Placeholder({ noun }: { noun: string }) {
  return (
    <span className="font-expressive text-title-medium inline-block border border-dashed border-outline px-2 py-1 text-on-surface-variant">
      [placeholder] {noun}
    </span>
  );
}

/** A figure of the data: monospaced, so columns line up. */
function Figure({ children }: { children: ReactNode }) {
  return <span className="font-expressive">{children}</span>;
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-title-large text-on-surface">
      {children}
    </h2>
  );
}

const th =
  'text-label-medium uppercase text-on-surface-variant px-2 py-2 text-left font-medium first:pl-0 last:pr-0 align-bottom';
const thRight = th.replace('text-left', 'text-right');
const td = 'px-2 py-2 align-baseline first:pl-0 last:pr-0';

function ZoneTable() {
  return (
    <table className="w-full border-collapse text-body-medium text-on-surface">
      <caption className="sr-only">Standard delivery by zone</caption>
      <thead>
        <tr className="border-b-2 border-on-surface">
          <th scope="col" className={th}>
            Zone
          </th>
          <th scope="col" className={th}>
            Distance
          </th>
          <th scope="col" className={th}>
            Delivered within
          </th>
          <th scope="col" className={thRight}>
            Price
          </th>
        </tr>
      </thead>
      <tbody>
        {zones.map((row) => (
          <tr key={row.zone} className="border-b border-outline-variant">
            <th
              scope="row"
              className={`${td} font-expressive text-title-medium text-left`}
            >
              Zone {row.zone}
            </th>
            <td className={td}>
              up to <Figure>{row.km}</Figure>
            </td>
            <td className={td}>
              <Figure>{row.minutes}</Figure>
            </td>
            <td
              className={`${td} font-expressive text-headline-medium whitespace-nowrap text-right`}
            >
              {row.price}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SupplementTable() {
  return (
    <table className="w-full border-collapse text-body-medium text-on-surface">
      <caption className="sr-only">Supplements</caption>
      <thead>
        <tr className="border-b-2 border-on-surface">
          <th scope="col" className={th}>
            Supplement
          </th>
          <th scope="col" className={th}>
            Meaning
          </th>
          <th scope="col" className={thRight}>
            Price
          </th>
        </tr>
      </thead>
      <tbody>
        {supplements.map((row) => (
          <tr key={row.name} className="border-b border-outline-variant">
            <th scope="row" className={`${td} text-title-medium text-left`}>
              {row.name}
            </th>
            <td className={td}>{row.meaning}</td>
            <td
              className={`${td} font-expressive text-headline-medium whitespace-nowrap text-right`}
            >
              {row.price}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tariff() {
  return (
    <section aria-labelledby="tariff" className="lg:col-span-7">
      <SectionTitle id="tariff">Tariff</SectionTitle>
      <div className="mt-2">
        <ZoneTable />
      </div>
      <p className="mt-2 text-body-medium text-on-surface-variant">
        The zone is that of the drop-off address. Distance is from the centre.
        The delivery time counts from the moment the parcel is ready for pickup.
      </p>
      <h3 className="mt-5 text-title-large text-on-surface">Supplements</h3>
      <div className="mt-2">
        <SupplementTable />
      </div>
    </section>
  );
}

function Booking() {
  return (
    <section
      id="booking"
      aria-labelledby="booking-title"
      className="scroll-mt-4 border border-outline bg-surface-container-lowest p-4 lg:col-span-5 lg:self-start"
    >
      <SectionTitle id="booking-title">Book</SectionTitle>
      <dl className="mt-2 border-t-2 border-on-surface">
        <div className="border-b border-outline-variant py-3">
          <dt className="text-title-medium text-on-surface">
            Phone the dispatch desk
          </dt>
          <dd className="mt-2">
            <Placeholder noun="phone" />
          </dd>
        </div>
        <div className="py-3">
          <dt className="text-title-medium text-on-surface">
            Ask for a business account
          </dt>
          <dd className="mt-1 text-body-medium text-on-surface-variant">
            Monthly invoice.
          </dd>
          <dd className="mt-2">
            <Placeholder noun="email" />
          </dd>
        </div>
      </dl>
    </section>
  );
}

function Carry() {
  return (
    <section aria-labelledby="carry" className="border-t-2 border-on-surface pt-2">
      <SectionTitle id="carry">What we carry</SectionTitle>
      <ul className="mt-2 border-t border-outline">
        {loads.map((load) => (
          <li
            key={load.name}
            className="flex items-baseline justify-between gap-4 border-b border-outline-variant py-2"
          >
            <span className="text-body-large text-on-surface">{load.name}</span>
            {load.weight ? (
              <span className="font-expressive text-title-medium whitespace-nowrap text-right">
                {load.weight}
              </span>
            ) : (
              <span className="font-expressive text-title-medium text-on-surface-variant">
                <span aria-hidden="true">–</span>
                <span className="sr-only">No weight given</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hours() {
  return (
    <section aria-labelledby="hours" className="border-t-2 border-on-surface pt-2">
      <SectionTitle id="hours">Opening hours</SectionTitle>
      <ul className="mt-2 border-t border-outline">
        {hours.map((row) => (
          <li
            key={row.days}
            className="flex items-baseline justify-between gap-4 border-b border-outline-variant py-2"
          >
            <span className="text-body-large text-on-surface">{row.days}</span>
            <span className="font-expressive text-title-medium whitespace-nowrap text-right">
              {row.times}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Who() {
  return (
    <section aria-labelledby="who" className="border-t-2 border-on-surface pt-2">
      <SectionTitle id="who">Who we are</SectionTitle>
      <p className="mt-2 border-t border-outline pt-2 text-body-large text-on-surface">
        We are a cooperative of <Figure>9</Figure> bike couriers, owned by its
        riders.
      </p>
    </section>
  );
}

const legalLinks = ['Legal', 'Privacy', 'Terms'];

export default function App() {
  return (
    <div className="dynamic min-h-screen bg-surface font-neutral text-on-surface">
      <ThemeProvider config={themeConfig} />

      <header className="bg-inverse-surface text-inverse-on-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 lg:px-6">
          <span className="font-expressive text-headline-small">Halde</span>
          <Button
            label="Book"
            href="#booking"
            variant="filled"
            size="small"
            shape="squared"
            shapeFeedback="none"
            className={{
              ...squared,
              button: 'rounded-none border border-inverse-on-surface',
            }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4 lg:px-6 lg:py-6">
        <h1 className="font-expressive text-headline-medium lg:text-headline-large">
          Bike couriers: envelopes, boxes to 10 kg, cargo to 80 kg.
        </h1>
        <p className="mt-2 text-body-large text-on-surface-variant">
          We carry by bike across town: find the zone of your drop-off, read the
          time and the price, then book.
        </p>

        <div className="mt-5 grid gap-x-8 gap-y-5 border-t-2 border-on-surface pt-3 lg:grid-cols-12">
          <Tariff />
          <Booking />
        </div>

        <div className="mt-5 grid gap-x-8 gap-y-5 lg:grid-cols-3">
          <Carry />
          <Hours />
          <Who />
        </div>
      </main>

      <footer className="bg-inverse-surface text-inverse-on-surface">
        <ul className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 py-3 text-body-medium lg:px-6">
          {legalLinks.map((name) => (
            <li key={name}>
              <a
                href="#"
                onClick={(event) => event.preventDefault()}
                className="font-expressive underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inverse-on-surface"
              >
                [placeholder] {name}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}

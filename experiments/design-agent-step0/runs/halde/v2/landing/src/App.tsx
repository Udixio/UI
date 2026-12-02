import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { hours, loads, supplements, zones } from './data';
import { Placeholder, SectionTitle, SquareButton } from './ui';

const headCell = 'text-label-medium py-2 uppercase font-medium';
const rowRule = 'border-outline-variant border-b';

function ZoneTable() {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">Standard tariff by drop-off zone</caption>
      <thead className="max-md:sr-only">
        <tr className="border-on-surface border-b-2">
          <th scope="col" className={`${headCell} w-24 pr-4`}>
            Zone
          </th>
          <th scope="col" className={`${headCell} pr-4`}>
            Distance from the centre
          </th>
          <th scope="col" className={`${headCell} pr-4`}>
            Standard, delivered within
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Price
          </th>
        </tr>
      </thead>
      <tbody>
        {zones.map((zone) => (
          <tr
            key={zone.letter}
            className={`${rowRule} max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-4 max-md:py-2`}
          >
            <th
              scope="row"
              className="font-expressive text-title-large py-3 pr-4 text-left max-md:col-start-1 max-md:row-start-1 max-md:py-0"
            >
              <span className="md:hidden">Zone </span>
              {zone.letter}
            </th>
            <td className="font-expressive text-body-large py-3 pr-4 max-md:col-start-1 max-md:row-start-2 max-md:py-0">
              {zone.distance}
            </td>
            <td className="font-expressive text-body-large py-3 pr-4 max-md:col-start-2 max-md:row-start-2 max-md:py-0 max-md:text-right">
              <span className="font-neutral md:hidden">within </span>
              {zone.within}
            </td>
            <td className="font-expressive text-headline-medium py-3 text-right max-md:col-start-2 max-md:row-start-1 max-md:py-0">
              {zone.price}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SupplementTable() {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">Supplements</caption>
      <thead className="max-md:sr-only">
        <tr className="border-on-surface border-b-2">
          <th scope="col" className={`${headCell} w-24 pr-4`}>
            Supplement
          </th>
          <th scope="col" className={`${headCell} pr-4`}>
            Meaning
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Price
          </th>
        </tr>
      </thead>
      <tbody>
        {supplements.map((supplement) => (
          <tr
            key={supplement.name}
            className={`${rowRule} max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-4 max-md:py-2`}
          >
            <th
              scope="row"
              className="text-title-large py-3 pr-4 text-left max-md:col-start-1 max-md:row-start-1 max-md:py-0"
            >
              {supplement.name}
            </th>
            <td className="text-body-large py-3 pr-4 max-md:col-span-2 max-md:row-start-2 max-md:py-0">
              {supplement.meaning}
            </td>
            <td className="font-expressive text-headline-medium py-3 text-right whitespace-nowrap max-md:col-start-2 max-md:row-start-1 max-md:py-0">
              {supplement.price}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tariff() {
  return (
    <section aria-labelledby="tariff" className="lg:col-span-8 lg:row-span-4">
      <SectionTitle id="tariff">Tariff</SectionTitle>
      <p className="text-body-large pb-3">
        The zone is that of the drop-off address. The delivery time counts from
        the moment the parcel is ready for pickup.
      </p>
      <ZoneTable />
      <h3 className="text-title-medium pt-6 pb-2">Supplements</h3>
      <SupplementTable />
    </section>
  );
}

function Booking() {
  return (
    <section
      id="book"
      aria-labelledby="book-title"
      className="lg:col-span-4 scroll-mt-4"
    >
      <SectionTitle id="book-title">Book</SectionTitle>
      <div className="border-outline bg-surface-container-lowest border">
        <div className="border-outline-variant flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b p-3">
          <div className="flex flex-col gap-1">
            <p className="text-title-medium">Phone the dispatch desk</p>
            <p>
              <Placeholder label="[placeholder] phone" />
            </p>
          </div>
          <SquareButton label="Book by phone" variant="filled" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3">
          <div className="flex flex-col gap-1">
            <p className="text-title-medium">Ask for a business account</p>
            <p className="text-body-medium">Monthly invoice.</p>
            <p>
              <Placeholder label="[placeholder] email" />
            </p>
          </div>
          <SquareButton label="Ask for an account" variant="outlined" />
        </div>
      </div>
    </section>
  );
}

function Carry() {
  return (
    <section aria-labelledby="carry" className="lg:col-span-4">
      <SectionTitle id="carry">What we carry</SectionTitle>
      <ul>
        {loads.map((load) => (
          <li
            key={load.name}
            className={`${rowRule} flex items-baseline justify-between gap-4 py-2`}
          >
            <span className="text-body-large">
              {load.name}
              {load.note ? (
                <span className="text-on-surface-variant">
                  {', '}
                  {load.note}
                </span>
              ) : null}
            </span>
            <span className="font-expressive text-body-large text-right whitespace-nowrap">
              {load.weight ?? '—'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hours() {
  return (
    <section aria-labelledby="hours" className="lg:col-span-4">
      <SectionTitle id="hours">Opening hours</SectionTitle>
      <ul>
        {hours.map((slot) => (
          <li
            key={slot.days}
            className={`${rowRule} flex items-baseline justify-between gap-4 py-2`}
          >
            <span className="text-body-large">{slot.days}</span>
            <span className="font-expressive text-body-large text-right whitespace-nowrap">
              {slot.times}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function About() {
  return (
    <section aria-labelledby="about" className="lg:col-span-4">
      <SectionTitle id="about">Who we are</SectionTitle>
      <p className="text-body-large">
        Nine rider-members own Halde and take the dispatch desk in turns.
      </p>
    </section>
  );
}

export default function App() {
  return (
    <div className="dynamic bg-surface text-on-surface font-neutral flex min-h-screen flex-col">
      <ThemeProvider config={themeConfig} />

      <header className="bg-inverse-surface text-inverse-on-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 md:px-6">
          <p className="font-expressive text-title-large">Halde</p>
          <nav aria-label="Page">
            <SquareButton label="Book" variant="filled" href="#book" onDark />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-8 md:px-6">
        <h1 className="text-headline-large">
          Bike couriers: envelopes, boxes to 10 kg, cargo to 80 kg.
        </h1>
        <p className="text-body-large pt-2 pb-6">
          We are a cooperative of nine bike couriers, owned by its riders.
        </p>

        <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-12">
          <Tariff />
          <Booking />
          <Carry />
          <Hours />
          <About />
        </div>
      </main>

      <footer className="bg-inverse-surface text-inverse-on-surface">
        <ul className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-1 px-4 py-3 md:px-6">
          {['Legal', 'Privacy', 'Terms'].map((name) => (
            <li key={name}>
              <a
                href="#book"
                onClick={(event) => event.preventDefault()}
                className="text-body-medium underline"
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

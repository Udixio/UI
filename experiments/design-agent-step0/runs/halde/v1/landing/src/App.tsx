import { Button, Card, Divider, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import {
  CARRY,
  HOURS,
  LEGAL,
  NAV,
  SUMMARY,
  SUPPLEMENTS,
  TARIFF_RULES,
  ZONES,
} from './content';
import { FOCUS, Fig, Placeholder, SectionHead } from './parts';

/** Square, flat, static: the brand's own shape for every Udixio button. */
const SQUARE = 'rounded-none';
const OUTLINED = `${SQUARE} border-on-surface text-on-surface`;
const BOX = 'rounded-none border-on-surface';
const BOX_TITLE =
  'text-title-large border-b border-on-surface bg-surface-container-high px-3 py-2';
const TABLE = 'w-full border-collapse border-2 border-on-surface';
const CAPTION =
  'text-title-large border-2 border-b-0 border-on-surface bg-surface-container-high px-2 py-2 text-left';
const TH =
  'text-label-medium px-2 py-2 text-left font-medium text-on-surface-variant';
const TD = 'px-2 py-3 align-middle';

function Header() {
  return (
    <header className="border-b-2 border-on-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 pt-3 lg:px-8 lg:py-2">
        <a
          href="#top"
          className={`text-headline-medium px-4 lg:px-0 ${FOCUS}`}
          aria-label="Halde, top of page"
        >
          Halde
        </a>
        <p className="text-label-large px-4 text-on-surface-variant lg:flex-1 lg:px-0">
          A bike-courier cooperative
        </p>
        <nav
          aria-label="Page sections"
          className="order-last mt-3 grid w-full grid-cols-4 border-t border-outline lg:order-none lg:mt-0 lg:flex lg:w-auto lg:border-0"
        >
          {NAV.map(({ href, label }) => (
            <Button
              key={href}
              href={href}
              label={label}
              variant="text"
              size="small"
              shapeFeedback="none"
              className={`${SQUARE} w-full justify-center lg:w-auto`}
            />
          ))}
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="top"
      className="mx-auto grid max-w-7xl lg:grid-cols-12"
    >
      <div className="flex flex-col gap-6 px-4 py-8 lg:col-span-7 lg:px-8 lg:py-12">
        <p className="text-label-large uppercase text-on-surface-variant">
          A cooperative of nine bike couriers, owned by its riders
        </p>
        <h1
          id="top"
          className="text-headline-large lg:text-display-medium [&>span]:block"
        >
          <span>What we carry,</span>
          <span>by when,</span>
          <span>for how much.</span>
        </h1>
        <p className="text-body-large max-w-prose">
          Halde picks up and delivers across town by bike, for local
          businesses. Read the tariff below, then phone the dispatch desk or
          ask for a business account.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            href="#book"
            label="Phone the dispatch desk"
            variant="filled"
            shapeFeedback="none"
            className={SQUARE}
          />
          <Button
            href="#book"
            label="Ask for a business account"
            variant="outlined"
            shapeFeedback="none"
            className={OUTLINED}
          />
        </div>
      </div>
      <div className="border-t-2 border-on-surface lg:col-span-5 lg:border-l-2 lg:border-t-0">
        <h2 className="text-title-large border-b-2 border-on-surface bg-surface-container-high px-4 py-2">
          The short answer
        </h2>
        <dl>
          {SUMMARY.map((row) => (
            <div
              key={row.term}
              className="grid grid-cols-[5rem_1fr] gap-x-3 border-b border-outline px-4 py-3 last:border-b-0"
            >
              <dt className="text-label-large uppercase text-on-surface-variant">
                {row.term}
              </dt>
              <dd className="text-body-large">
                {'figure' in row ? <Fig>{row.detail}</Fig> : row.detail}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Carry() {
  return (
    <section aria-labelledby="carry-title">
      <SectionHead
        id="carry-title"
        n="01"
        title="What we carry"
        aside="Delivery up to 12 km from the centre"
      />
      <div id="carry" className="mx-auto max-w-7xl p-4 lg:p-8">
        <ul className="grid gap-4 lg:grid-cols-3">
          {CARRY.map((item, i) => (
            <li key={item.tag}>
              <Card variant="outlined" className={`${BOX} h-full`}>
                <div className="flex items-stretch justify-between border-b border-on-surface">
                  <p className="text-label-large px-3 py-2 uppercase">
                    {item.tag}
                  </p>
                  <Fig className="text-title-large border-l border-on-surface px-3 py-2">
                    {i + 1}
                  </Fig>
                </div>
                <div className="flex flex-col gap-3 p-3">
                  <h3 className="text-headline-small lg:text-headline-medium">
                    {item.title}
                  </h3>
                  <p className="text-body-large text-on-surface-variant">
                    {item.note}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ZoneTable() {
  return (
    <table className={TABLE}>
      <caption className={CAPTION}>Standard delivery, by zone</caption>
      <thead>
        <tr className="border-y-2 border-on-surface">
          <th scope="col" className={TH}>
            Zone
          </th>
          <th scope="col" className={TH}>
            Distance from the centre
          </th>
          <th scope="col" className={`${TH} text-right`}>
            Delivered within
          </th>
          <th scope="col" className={`${TH} text-right`}>
            Price
          </th>
        </tr>
      </thead>
      <tbody>
        {ZONES.map((z) => (
          <tr key={z.zone} className="border-b border-outline last:border-b-0">
            <th scope="row" className={`${TD} text-left`}>
              <span className="font-expressive text-title-large inline-flex size-9 items-center justify-center bg-inverse-surface text-inverse-on-surface">
                <span className="sr-only">Zone </span>
                {z.zone}
              </span>
            </th>
            <td className={`${TD} text-body-large`}>{z.distance}</td>
            <td className={`${TD} text-right`}>
              <Fig className="text-title-large">{z.within}</Fig>
            </td>
            <td className={`${TD} text-right`}>
              <Fig className="text-headline-small lg:text-headline-medium">
                {z.price}
              </Fig>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SupplementTable() {
  return (
    <table className={TABLE}>
      <caption className={CAPTION}>Supplements</caption>
      <thead>
        <tr className="border-y-2 border-on-surface">
          <th scope="col" className={TH}>
            Supplement
          </th>
          <th scope="col" className={TH}>
            Meaning
          </th>
          <th scope="col" className={`${TH} text-right`}>
            Price
          </th>
        </tr>
      </thead>
      <tbody>
        {SUPPLEMENTS.map((s) => (
          <tr key={s.name} className="border-b border-outline last:border-b-0">
            <th scope="row" className={`${TD} text-title-large text-left`}>
              {s.name}
            </th>
            <td className={`${TD} text-body-large`}>{s.meaning}</td>
            <td className={`${TD} text-right`}>
              <Fig className="text-title-large whitespace-nowrap">
                {s.price}
              </Fig>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tariffs() {
  return (
    <section aria-labelledby="tariffs-title">
      <SectionHead
        id="tariffs-title"
        n="02"
        title="Tariffs"
        aside="All prices per delivery"
      />
      <div
        id="tariffs"
        className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-12 lg:p-8"
      >
        <div className="flex flex-col gap-4 lg:col-span-7">
          <ZoneTable />
          <dl className="grid border-2 border-on-surface sm:grid-cols-2">
            {TARIFF_RULES.map((r) => (
              <div
                key={r.term}
                className="border-b border-outline p-3 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"
              >
                <dt className="text-label-large uppercase text-on-surface-variant">
                  {r.term}
                </dt>
                <dd className="text-body-large mt-1">{r.rule}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-4 lg:col-span-5">
          <SupplementTable />
          <div className="border-2 border-on-surface">
            <p className="text-label-large border-b border-on-surface bg-surface-container-high px-3 py-2 uppercase">
              Worked example: zone B, express
            </p>
            <p className="p-3">
              <Fig className="text-headline-small lg:text-headline-medium">
                €9.00 + €4.00 = €13.00
              </Fig>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Book() {
  return (
    <section aria-labelledby="book-title">
      <SectionHead
        id="book-title"
        n="03"
        title="How to book"
        aside="Phone, or ask for a business account"
      />
      <div
        id="book"
        className="mx-auto grid max-w-7xl gap-4 p-4 lg:grid-cols-3 lg:p-8"
      >
        <Card variant="outlined" className={BOX}>
          <h3 className={BOX_TITLE}>Opening hours</h3>
          <dl>
            {HOURS.map((h) => (
              <div
                key={h.days}
                className="flex items-baseline justify-between gap-3 border-b border-outline px-3 py-3 last:border-b-0"
              >
                <dt className="text-body-large">{h.days}</dt>
                <dd>
                  <Fig className="text-title-large">{h.time}</Fig>
                </dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card variant="outlined" className={BOX}>
          <h3 className={BOX_TITLE}>Phone the dispatch desk</h3>
          <div className="flex flex-col items-start gap-4 p-3">
            <p className="text-body-large">
              Give the pickup, the drop-off and the parcel. The zone is that of
              the drop-off address.
            </p>
            <p className="text-body-large">
              Phone: <Placeholder>[placeholder] phone number</Placeholder>
            </p>
            <Button
              href="#book"
              label="Phone the dispatch desk"
              variant="filled"
              shapeFeedback="none"
              className={SQUARE}
            />
          </div>
        </Card>
        <Card variant="outlined" className={BOX}>
          <h3 className={BOX_TITLE}>Business account</h3>
          <div className="flex flex-col items-start gap-4 p-3">
            <p className="text-body-large">
              Ask for a business account and receive one invoice a month.
            </p>
            <p className="text-body-large">
              Email: <Placeholder>[placeholder] email address</Placeholder>
            </p>
            <Button
              href="#book"
              label="Ask for a business account"
              variant="outlined"
              shapeFeedback="none"
              className={OUTLINED}
            />
          </div>
        </Card>
      </div>
    </section>
  );
}

function Who() {
  return (
    <section aria-labelledby="who-title">
      <SectionHead
        id="who-title"
        n="04"
        title="Who we are"
        aside="Nine riders, one cooperative"
      />
      <div
        id="who"
        className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-12 lg:p-8"
      >
        <div className="flex flex-col gap-4 lg:col-span-7">
          <p className="text-headline-small lg:text-headline-medium">
            A cooperative of nine bike couriers, owned by its riders.
          </p>
          <p className="text-body-large max-w-prose">
            We are nine rider-members. We take the dispatch desk in turns, so
            the person who sends your parcel on its way is a courier too.
          </p>
        </div>
        <div className="flex min-h-40 items-center justify-center border-2 border-dashed border-on-surface p-4 lg:col-span-5">
          <Placeholder className="border-0">
            [placeholder] photograph of the riders
          </Placeholder>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t-2 border-on-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <p className="text-title-large">Halde</p>
        <Divider className="border-on-surface lg:hidden" />
        <ul className="flex flex-col gap-2 lg:flex-row lg:gap-6">
          {LEGAL.map((label) => (
            <li key={label}>
              <a
                href="#top"
                className={`font-expressive text-label-large underline underline-offset-4 ${FOCUS}`}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div className="dynamic font-neutral min-h-screen bg-surface text-on-surface">
      <ThemeProvider config={themeConfig} />
      <a
        href="#carry-title"
        className={`sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-surface focus:p-2 ${FOCUS}`}
      >
        Skip to content
      </a>
      <Header />
      <main>
        <Hero />
        <Carry />
        <Tariffs />
        <Book />
        <Who />
      </main>
      <Footer />
    </div>
  );
}

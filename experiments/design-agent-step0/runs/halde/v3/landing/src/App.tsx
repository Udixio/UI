import { Button, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { Booking } from './Booking';
import { legalLinks } from './data';
import { About, Carry, Hours } from './Facts';
import { Tariff } from './Tariff';

export default function App() {
  return (
    <div className="dynamic min-h-screen bg-surface font-neutral text-on-surface">
      <ThemeProvider config={themeConfig} />

      <header className="sticky top-0 z-10 bg-inverse-surface text-inverse-on-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 lg:px-6">
          <span className="font-expressive text-title-large font-bold">Halde</span>
          <Button
            label="Book"
            variant="filled"
            shape="squared"
            shapeFeedback="none"
            href="#book"
            className={{
              button: 'rounded-none border border-inverse-on-surface',
              stateLayer: 'rounded-none',
            }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-8 pt-6 lg:px-6">
        <h1 className="text-headline-large">Bike couriers: envelopes, boxes to 10 kg, cargo to 80 kg.</h1>
        <p className="mt-2 border-b-2 border-on-surface pb-4 text-body-large">
          We carry across town, Monday to Friday 07:30 to 19:00 and Saturday 09:00 to 14:00. Zone, delivery time and
          price are below.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <Tariff />
          </div>
          <div className="lg:col-span-5">
            <Booking />
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3 lg:gap-8">
          <Carry />
          <Hours />
          <About />
        </div>
      </main>

      <footer className="bg-inverse-surface text-inverse-on-surface">
        <ul className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 py-4 text-body-medium lg:px-6">
          {legalLinks.map((label) => (
            <li key={label}>
              <a
                href="#"
                onClick={(event) => event.preventDefault()}
                className="font-expressive underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-inverse-on-surface"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}

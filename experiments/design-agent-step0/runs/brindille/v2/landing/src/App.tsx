import { Button, Card, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

const facts = [
  {
    hand: 'A short list each morning',
    text: 'Brindille lists the plants that need something today and says exactly what to do.',
  },
  {
    hand: 'Houseplants and balcony herbs',
    text: 'Brindille knows forty common houseplants and balcony herbs.',
  },
  {
    hand: 'Care that follows the seasons',
    text: 'It adjusts to the season, so it does not ask for the same thing in January and in July.',
  },
];

const footerItems = ['[placeholder] Contact', '[placeholder] Legal'];

function Header() {
  return (
    <header className="flex items-center gap-4 py-6">
      <div
        className="text-label-small text-on-surface-variant border-outline flex h-12 w-28 shrink-0 items-center justify-center rounded-md border border-dashed text-center"
        role="img"
        aria-label="[placeholder] logo"
      >
        [placeholder] logo
      </div>
      <p className="text-headline-small text-on-surface">Brindille</p>
    </header>
  );
}

function CareLabel() {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-body-medium text-on-surface-variant">
        An example from a morning list
      </figcaption>
      <Card variant="filled" className="flex flex-col gap-2 p-5">
        <p className="text-title-medium text-on-surface">Pothos &ldquo;Gus&rdquo;</p>
        <p className="text-label-medium text-on-surface-variant">
          Living-room shelf
        </p>
        <p className="text-headline-small text-on-surface">Water, 200 ml</p>
      </Card>
    </figure>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="grid items-center gap-8 py-8 lg:grid-cols-2 lg:gap-16 lg:py-16"
    >
      <div className="flex flex-col items-start gap-8">
        <h1
          id="hero-heading"
          className="text-display-small text-on-surface max-w-[14ch] text-balance"
        >
          Know what your plants need today
        </h1>
        <p className="text-body-large text-on-surface-variant max-w-prose">
          Brindille is free while in beta and runs in your browser, with
          nothing to install.
        </p>
        <Button label="Start using Brindille" variant="filled" size="large" />
      </div>
      <CareLabel />
    </section>
  );
}

function Facts() {
  return (
    <section aria-label="What Brindille does" className="py-8 lg:py-12">
      <ul className="grid list-none gap-8 p-0 md:grid-cols-3">
        {facts.map((fact) => (
          <li key={fact.hand} className="flex">
            <Card variant="filled" className="flex w-full flex-col gap-3 p-5">
              <h2 className="text-headline-small text-on-surface">
                {fact.hand}
              </h2>
              <p className="text-body-large text-on-surface-variant">
                {fact.text}
              </p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Footer() {
  return (
    <footer className="py-8">
      <ul className="text-label-large text-on-surface-variant flex list-none flex-wrap gap-x-8 gap-y-3 p-0">
        {footerItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </footer>
  );
}

export default function App() {
  return (
    <div className="dynamic bg-surface text-on-surface min-h-screen">
      <ThemeProvider config={themeConfig} />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6">
        <Header />
        <main className="flex flex-col gap-8">
          <Hero />
          <Facts />
        </main>
        <Footer />
      </div>
    </div>
  );
}

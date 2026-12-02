import type { ReactNode } from 'react';
import { Button, Card, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

/** One care label: the signature unit of the brand, used for the example and for each fact. */
function CareLabel({ children }: { children: ReactNode }) {
  return (
    <Card variant="filled" className="flex flex-col gap-3 bg-surface-container p-6">
      {children}
    </Card>
  );
}

const facts = [
  {
    line: 'What to do, each morning',
    sentence:
      'Brindille lists the plants that need something today and says exactly what to do.',
  },
  {
    line: 'Houseplants and balcony herbs',
    sentence:
      'Brindille knows 40 common ones, such as basil, pothos and monstera.',
  },
  {
    line: 'Advice that follows the season',
    sentence:
      'Brindille adjusts to the season, so it does not ask for the same thing in January and in July.',
  },
];

const footerLinks = ['[placeholder] Contact', '[placeholder] Legal'];

export default function App() {
  return (
    <div className="dynamic flex min-h-screen flex-col">
      <ThemeProvider config={themeConfig} />

      <header className="mx-auto flex w-full max-w-5xl items-center gap-3 px-6 pt-6">
        <div className="border border-dashed border-outline px-3 py-2 text-label-medium text-on-surface-variant">
          [placeholder] logo
        </div>
        <p className="text-headline-small font-expressive text-on-surface">
          Brindille
        </p>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-6 py-10 lg:gap-16 lg:py-16">
        <section
          aria-labelledby="hero-title"
          className="grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-16"
        >
          <div className="flex flex-col items-start gap-6">
            <h1
              id="hero-title"
              className="text-display-small font-expressive text-on-surface"
            >
              Know what each plant needs today
            </h1>
            <p className="text-body-large text-on-surface-variant">
              Free while in beta, it runs in your browser with nothing to
              install.
            </p>
            <Button
              label="Start using Brindille"
              variant="filled"
              size="large"
              className="w-full lg:w-auto"
            />
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-label-medium text-on-surface-variant">
              What Brindille says
            </p>
            <CareLabel>
              <div className="flex flex-col gap-1">
                <p className="text-title-medium text-on-surface">
                  Pothos &ldquo;Gus&rdquo;
                </p>
                <p className="text-label-medium text-on-surface-variant">
                  Living-room shelf
                </p>
              </div>
              <p className="text-headline-small font-expressive text-on-surface">
                Water, 200 ml
              </p>
            </CareLabel>
          </div>
        </section>

        <section aria-label="What Brindille does">
          <ul className="grid list-none gap-8 p-0 lg:grid-cols-3">
            {facts.map((fact) => (
              <li key={fact.line} className="flex">
                <CareLabel>
                  <h2 className="text-headline-small font-expressive text-on-surface">
                    {fact.line}
                  </h2>
                  <p className="text-body-large text-on-surface-variant">
                    {fact.sentence}
                  </p>
                </CareLabel>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-8 px-6 pb-8">
        {footerLinks.map((label) => (
          <a
            key={label}
            href="#"
            onClick={(event) => event.preventDefault()}
            className="py-3 text-label-large text-on-surface-variant underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {label}
          </a>
        ))}
      </footer>
    </div>
  );
}

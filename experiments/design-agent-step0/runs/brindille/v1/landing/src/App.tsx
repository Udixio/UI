import type { ReactNode } from 'react';
import { Button, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

const FACTS = [
  {
    title: 'A short list every morning',
    body: 'Each morning it lists the plants that need something today and says exactly what to do.',
  },
  {
    title: '40 plants it knows by heart',
    body: 'It knows 40 common houseplants and balcony herbs.',
  },
  {
    title: 'It follows the seasons',
    body: 'It adjusts to the season, so it does not ask for the same thing in January and in July.',
  },
];

const EXAMPLE_TASKS = [
  { plant: 'Basil', task: 'Water, 100 ml' },
  { plant: 'Monstera', task: 'Turn the pot a quarter turn towards the window' },
];

const FOOTER_LINKS = [
  '[placeholder] Contact',
  '[placeholder] Privacy',
  '[placeholder] Terms',
];

/** Visible stand-in for material the client has not supplied. */
function Placeholder({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={
        'flex items-center justify-center rounded-3xl border-2 border-dashed border-outline bg-surface-container p-6 text-center text-body-large text-on-surface-variant ' +
        className
      }
    >
      {children}
    </div>
  );
}

/** The handwritten care label tied to a cutting, with a sample morning. */
function CareLabel() {
  return (
    <figure className="relative w-full max-w-72 rotate-2 rounded-2xl bg-tertiary-container px-6 pb-6 pt-10 text-on-tertiary-container shadow-2">
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-3 size-4 -translate-x-1/2 rounded-full border-2 border-outline bg-surface"
      />
      <figcaption className="font-expressive text-headline-small">
        Example morning, Tuesday 14 April
      </figcaption>
      <ul className="mt-3 space-y-3">
        {EXAMPLE_TASKS.map(({ plant, task }) => (
          <li key={plant}>
            <p className="font-expressive text-title-large font-semibold">
              {plant}
            </p>
            <p className="font-expressive text-title-large font-semibold">
              {task}
            </p>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function StartButton({ className = '' }: { className?: string }) {
  return (
    <Button
      label="Start using Brindille"
      variant="filled"
      size="large"
      className={className}
    />
  );
}

export default function App() {
  return (
    <div className="dynamic min-h-screen bg-surface text-on-surface">
      <ThemeProvider config={themeConfig} />

      <header className="mx-auto flex w-full max-w-6xl items-center px-6 py-6 md:px-10">
        <p className="font-expressive text-headline-small text-primary">
          Brindille
        </p>
      </header>

      <main>
        <section
          aria-labelledby="hero-title"
          className="mx-auto grid w-full max-w-6xl gap-12 px-6 pb-16 pt-6 md:grid-cols-2 md:items-center md:gap-16 md:px-10 md:pb-24 md:pt-12"
        >
          <div className="flex flex-col items-start gap-6">
            <h1
              id="hero-title"
              className="text-headline-large text-on-surface md:text-display-medium"
            >
              Each morning, a note on what your plants need.
            </h1>
            <p className="max-w-prose text-body-large text-on-surface-variant">
              Brindille tells you which of your plants needs something today
              and exactly what to do. It is made for people with their first
              plants, and takes about two minutes.
            </p>
            <div className="flex flex-col items-start gap-3">
              <StartButton />
              <p className="text-body-medium text-on-surface-variant">
                Free while in beta. Runs in your browser, with nothing to
                install.
              </p>
            </div>
          </div>

          <div className="relative flex flex-col md:mb-10">
            <Placeholder className="h-72 md:h-[26rem]">
              [placeholder] Photo of a plant on a lived-in kitchen windowsill
            </Placeholder>
            <div className="-mt-12 mr-2 flex justify-end md:absolute md:-bottom-10 md:-right-4 md:mt-0 md:mr-0">
              <CareLabel />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="facts-title"
          className="bg-surface-container-low"
        >
          <div className="mx-auto w-full max-w-6xl px-6 py-16 md:px-10 md:py-24">
            <h2
              id="facts-title"
              className="text-headline-medium text-on-surface"
            >
              What Brindille does for you
            </h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-12">
              {FACTS.map(({ title, body }, index) => (
                <li
                  key={title}
                  className="flex flex-col gap-3 border-t-2 border-outline-variant pt-6"
                >
                  <span
                    aria-hidden="true"
                    className="font-expressive text-headline-medium text-primary"
                  >
                    {index + 1}
                  </span>
                  <h3 className="font-expressive text-headline-small text-on-surface">
                    {title}
                  </h3>
                  <p className="text-body-large text-on-surface-variant">
                    {body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          aria-labelledby="closing-title"
          className="mx-auto w-full max-w-6xl px-6 py-16 md:px-10 md:py-24"
        >
          <div className="flex flex-col items-start gap-6 rounded-3xl bg-primary-container px-6 py-10 text-on-primary-container md:flex-row md:items-center md:justify-between md:px-12 md:py-14">
            <div className="max-w-xl">
              <h2 id="closing-title" className="text-headline-medium">
                A friend thought of you and your plants.
              </h2>
              <p className="mt-3 text-body-large">
                Brindille is free while in beta and runs in your browser, with
                nothing to install.
              </p>
            </div>
            <StartButton />
          </div>
        </section>
      </main>

      <footer className="border-t border-outline-variant">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
          <p className="font-expressive text-title-large text-on-surface-variant">
            Brindille
          </p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {FOOTER_LINKS.map((label) => (
                <li key={label}>
                  <a
                    href="#top"
                    onClick={(event) => event.preventDefault()}
                    className="text-body-medium text-on-surface-variant underline underline-offset-4"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}

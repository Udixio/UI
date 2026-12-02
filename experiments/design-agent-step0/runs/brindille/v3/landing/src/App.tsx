import type { ReactNode } from 'react';
import { Button, Card, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

type CareLabelProps = {
  /** The hand line: at most 6 words. */
  hand: string;
  /** Heading level of the hand line, or a plain paragraph for the worked example. */
  as: 'h2' | 'p';
  children: ReactNode;
};

/** The care label: one hand line, then one sentence. Used for the worked example and for each fact. */
function CareLabel({ hand, as: HandLine, children }: CareLabelProps) {
  return (
    <Card variant="filled" className="flex h-full flex-col gap-3 p-6">
      <HandLine className="text-headline-small text-on-surface">{hand}</HandLine>
      <p className="text-body-large text-on-surface-variant">{children}</p>
    </Card>
  );
}

const facts = [
  {
    hand: 'Your list, every morning',
    text: 'Each morning it lists the plants that need something today and says exactly what to do.',
  },
  {
    hand: 'It knows 40 plants',
    text: 'Common houseplants and balcony herbs, from basil to monstera.',
  },
  {
    hand: 'Care that follows the seasons',
    text: 'It does not ask for the same thing in January and in July.',
  },
];

const footerLinks = ['[placeholder] Contact', '[placeholder] Legal'];

export default function App() {
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <div className="bg-surface text-on-surface flex min-h-screen flex-col">
        <header className="mx-auto flex w-full max-w-5xl items-center gap-3 px-6 pt-8">
          <div className="border-outline text-on-surface-variant text-label-large flex h-12 items-center rounded-lg border border-dashed px-3">
            [placeholder] logo
          </div>
          <p className="text-headline-small text-on-surface">Brindille</p>
        </header>

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-16 px-6 py-10 lg:gap-20 lg:py-16">
          <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
            <div className="flex flex-col gap-6">
              <h1 className="text-display-small text-on-surface text-balance">
                Know what your plants need today
              </h1>
              <p className="text-body-large text-on-surface-variant">
                Free while in beta. Runs in your browser; nothing to install.
              </p>
              <Button
                label="Start using Brindille"
                variant="filled"
                className="w-full md:w-auto md:self-start"
              />
            </div>
            <figure className="flex flex-col gap-3">
              <CareLabel hand="Gus: water, 200 ml" as="p">
                Pothos on the living-room shelf. Due Monday 13 April.
              </CareLabel>
              <figcaption className="text-label-large text-on-surface-variant">
                This is how Brindille words it.
              </figcaption>
            </figure>
          </section>

          <section
            aria-label="What Brindille does"
            className="grid gap-8 lg:grid-cols-3"
          >
            {facts.map((fact) => (
              <CareLabel key={fact.hand} hand={fact.hand} as="h2">
                {fact.text}
              </CareLabel>
            ))}
          </section>
        </main>

        <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-8 px-6 pb-8">
          {footerLinks.map((label) => (
            <a
              key={label}
              href="#"
              onClick={(event) => event.preventDefault()}
              className="text-label-large text-on-surface-variant flex min-h-12 items-center underline"
            >
              {label}
            </a>
          ))}
        </footer>
      </div>
    </div>
  );
}

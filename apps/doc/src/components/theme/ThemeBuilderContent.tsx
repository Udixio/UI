import type { ReactNode } from 'react';
import { ThemePalette } from './ThemePalette';
import { ThemeShowcase } from './ThemeShowcase';
import { ThemeTokens } from './ThemeTokens';

const Section = ({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
}) => (
  <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
    <h2 id={`${id}-title`} className="text-headline-small text-on-surface">
      {title}
    </h2>
    <p className="mt-1 mb-5 text-body-medium text-on-surface-variant">
      {description}
    </p>
    {children}
  </section>
);

/** What the theme gives: an application in its colours, its palettes and its tokens. */
export const ThemeBuilderContent = () => (
  <div className="@container/preview grid gap-14">
    <Section
      id="section-preview"
      title="Preview"
      description={
        <>
          Real components, in your theme. Try them.{' '}
          <span className="pointer-coarse:hidden">Point anywhere</span>
          <span className="hidden pointer-coarse:inline">
            Press and hold anywhere
          </span>{' '}
          to see the color that is there, and the component it belongs to, by
          their names in the theme.
        </>
      }
    >
      <ThemeShowcase />
    </Section>
    <Section
      id="section-palette"
      title="Palette"
      description="Each color, from its lightest tone to its darkest. Press one to copy it."
    >
      <ThemePalette />
    </Section>
    <Section
      id="section-tokens"
      title="Tokens"
      description="The colors by the job they do. Press one to copy it."
    >
      <ThemeTokens />
    </Section>
  </div>
);

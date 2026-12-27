import { useEffect, useState } from 'react';
import { Tab, Tabs } from '@udixio/ui-react';

const SECTIONS = [
  { id: 'section-customize', label: 'Customize' },
  { id: 'section-preview', label: 'Preview' },
  { id: 'section-palette', label: 'Palette' },
  { id: 'section-tokens', label: 'Tokens' },
] as const;

/** Where a section's top must be, as a share of the window, for the section to be the current one. */
const CURRENT_AT = 0.5;

/** The sections of the builder. `withSettings` lists the settings too, for a page where they are above the others and not beside. */
export const ThemeBuilderNav = ({
  withSettings = false,
}: {
  withSettings?: boolean;
}) => {
  const sections = withSettings ? SECTIONS : SECTIONS.slice(1);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const update = () => {
      const limit = window.innerHeight * CURRENT_AT;
      const passed = sections.filter(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top <= limit;
      });
      setActive(Math.max(0, passed.length - 1));
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
    // The sections only follow `withSettings`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withSettings]);

  return (
    <Tabs
      selectedTab={active}
      className={() => ({
        tabs: 'mx-auto w-fit max-w-full overflow-hidden rounded-full bg-surface-container-high shadow-2',
      })}
    >
      {sections.map(({ id, label }) => (
        <Tab
          key={id}
          label={label}
          onClick={() => document.getElementById(id)?.scrollIntoView()}
          className={() => ({ tab: 'rounded-full' })}
        />
      ))}
    </Tabs>
  );
};

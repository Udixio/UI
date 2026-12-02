import { useState } from 'react';
import { Checkbox, Fab, ThemeProvider } from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import themeConfig from '../theme.config';
import {
  CARES,
  TODAY_LABEL,
  countInWords,
  firstName,
  formatClock,
  joinNames,
  type Care,
} from './care';
import { CareLabel } from './CareLabel';

const summaryOf = (care: Care) => `${firstName(care)}: ${care.summary.toLowerCase()}`;

export default function App() {
  const [cares, setCares] = useState<Care[]>(CARES);
  const [announcement, setAnnouncement] = useState('');

  const todo = cares.filter((c) => c.state !== 'upcoming' && !c.doneAt);
  const done = cares.filter((c) => c.state !== 'upcoming' && c.doneAt);
  const upcoming = cares.filter((c) => c.state === 'upcoming');

  const setDone = (care: Care, isDone: boolean) => {
    setCares((all) =>
      all.map((c) =>
        c.id === care.id
          ? { ...c, doneAt: isDone ? formatClock(new Date()) : undefined }
          : c,
      ),
    );
    if (!isDone) return setAnnouncement(`${firstName(care)} is back in today's list.`);
    const next = upcoming.find((u) => u.plant === care.plant);
    setAnnouncement(
      next
        ? `Done. ${firstName(care)} is set until ${next.dateLabel}.`
        : `Done. ${firstName(care)}.`,
    );
  };

  const names = todo.map(firstName);
  const lead = todo.length
    ? `${joinNames(names)}: ${countInWords(todo.length)} ${todo.length === 1 ? 'plant needs' : 'plants need'} something today.`
    : 'Nothing needs you today. Your plants are fine until Thursday.';

  return (
    <div className="dynamic min-h-screen bg-surface font-neutral text-on-surface">
      <ThemeProvider config={themeConfig} />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 pt-10 pb-36">
        <header className="flex flex-col gap-3">
          <h1 className="font-expressive text-headline-md">{TODAY_LABEL}</h1>
          <p className="text-body-lg">{lead}</p>
        </header>

        {todo.length > 0 && (
          <section aria-label="To do today">
            <ul className="flex flex-col gap-4">
              {todo.map((care) => (
                <li key={care.id}>
                  <CareLabel care={care} onDone={(d) => setDone(care, d)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {done.length > 0 && (
          <section className="flex flex-col gap-3" aria-labelledby="done-heading">
            <h2 id="done-heading" className="text-title-md">
              Done today
            </h2>
            <ul className="flex flex-col gap-1">
              {done.map((care) => {
                const id = `${care.id}-undo`;
                return (
                  <li key={care.id} className="flex items-center gap-3">
                    <Checkbox
                      id={id}
                      checked
                      onCheckedChange={(d) => setDone(care, d)}
                    />
                    <label
                      htmlFor={id}
                      className="text-body-md text-on-surface-variant"
                    >
                      {summaryOf(care)}, {care.doneAt}
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="flex flex-col gap-3" aria-labelledby="upcoming-heading">
          <h2 id="upcoming-heading" className="text-title-md">
            Coming up
          </h2>
          <ul className="flex flex-col gap-2">
            {upcoming.map((care) => (
              <li key={care.id} className="text-body-md">
                {summaryOf(care)}, {care.dateLabel}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div className="fixed end-6 bottom-6">
        <Fab label="Add a plant" icon={iAdd} extended />
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

import { useState } from 'react';
import { Fab, ThemeProvider } from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { Checkbox } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { CareLabel } from './CareLabel';
import { careNow, comingUp, doneToday, todayLabel, type Task } from './tasks';

const countWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

const firstName = (task: Task) => task.nickname ?? task.plant;

/** "Gus, Basil and Monstera" */
function joinNames(names: string[]) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export default function App() {
  // Ids of the care items marked done; the finished item from the brief starts done.
  const [doneIds, setDoneIds] = useState<string[]>(doneToday.map((t) => t.id));

  const allToday = [...careNow, ...doneToday];
  const pending = careNow.filter((t) => !doneIds.includes(t.id));
  const finished = allToday.filter((t) => doneIds.includes(t.id));

  const setDone = (id: string, done: boolean) =>
    setDoneIds((ids) =>
      done ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((i) => i !== id),
    );

  const next = comingUp[0];
  const summary =
    pending.length === 0
      ? `Nothing needs you today. ${firstName(next)} is next, ${next.date}.`
      : `${joinNames(pending.map(firstName))} ${
          pending.length === 1 ? 'needs' : 'need'
        } something today: ${countWords[pending.length].toLowerCase()} ${
          pending.length === 1 ? 'plant' : 'plants'
        }.`;

  return (
    <div className="dynamic min-h-screen">
      <ThemeProvider config={themeConfig} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 pb-32 pt-10 md:pt-16">
        <header className="flex flex-col gap-2">
          <h1 className="text-headline-medium">{todayLabel}</h1>
          <p className="text-body-large" aria-live="polite">
            {summary}
          </p>
        </header>

        {pending.length > 0 ? (
          <section aria-labelledby="care-now">
            <h2 id="care-now" className="sr-only">
              Care for today
            </h2>
            <ul className="flex flex-col gap-4">
              {pending.map((task) => (
                <li key={task.id}>
                  <CareLabel task={task} onDone={(id) => setDone(id, true)} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {finished.length > 0 ? (
          <section aria-labelledby="done-today" className="flex flex-col gap-3">
            <h2 id="done-today" className="text-title-medium">
              Done today
            </h2>
            <ul className="flex flex-col gap-2">
              {finished.map((task) => {
                const id = `finished-${task.id}`;
                return (
                  <li
                    key={task.id}
                    className="flex items-center gap-1 text-body-medium text-on-surface-variant"
                  >
                    <Checkbox
                      id={id}
                      checked
                      onCheckedChange={() => setDone(task.id, false)}
                    />
                    <label htmlFor={id}>
                      {task.nickname ?? task.plant} · {task.instruction}
                      {task.doneAt ? ` · ${task.doneAt}` : ''}
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="coming-up" className="flex flex-col gap-3">
          <h2 id="coming-up" className="text-title-medium">
            Coming up
          </h2>
          <ul className="flex flex-col gap-2">
            {comingUp.map((task) => (
              <li
                key={task.id}
                className="flex flex-col text-body-medium text-on-surface-variant sm:flex-row sm:justify-between sm:gap-4"
              >
                <span>
                  {firstName(task)} · {task.instruction}
                </span>
                <span>{task.date}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div className="fixed bottom-6 end-6">
        <Fab label="Add a plant" icon={iAdd} extended />
      </div>
    </div>
  );
}

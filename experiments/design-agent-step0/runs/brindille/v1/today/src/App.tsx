import { useEffect, useState } from 'react';
import { Fab, Presence, ThemeProvider } from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import '@udixio/motion/presets';
import themeConfig from '../theme.config';
import {
  SAMPLE_DAY,
  initialTasks,
  plantById,
  plantLabel,
  type Task,
} from './data';
import { PlantsPanel } from './PlantsPanel';
import { TaskCard, markDoneId, undoId } from './TaskCard';
import { UpcomingList } from './UpcomingList';

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

const headline = (open: number): string => {
  if (open === 0) return 'Nothing left for today';
  const count = COUNT_WORDS[open] ?? String(open);
  return `${count} small ${open === 1 ? 'job' : 'jobs'} today`;
};

const subline = (open: number, done: number): string => {
  if (open === 0) return 'Everything is done. Enjoy your plants.';
  const doneNote =
    done === 0
      ? ''
      : done === 1
        ? 'One is already done. '
        : `${COUNT_WORDS[done] ?? done} are already done. `;
  return `${doneNote}Take them one at a time.`;
};

type Focus = { id: string };

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [announcement, setAnnouncement] = useState('');
  const [focusTarget, setFocusTarget] = useState<Focus | null>(null);

  const dueToday = tasks.filter((task) => task.when !== 'later');
  const open = dueToday.filter((task) => task.doneAt === undefined);
  const done = dueToday.filter((task) => task.doneAt !== undefined);
  const upcoming = tasks.filter((task) => task.when === 'later');

  // After a task changes list, the button that was pressed is gone: focus goes
  // to its counterpart so a keyboard user keeps their place.
  useEffect(() => {
    if (!focusTarget) return;
    document.getElementById(focusTarget.id)?.focus();
    setFocusTarget(null);
  }, [focusTarget, tasks]);

  const setDoneAt = (taskId: string, doneAt: string | undefined) => {
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (!task) return;
    const label = plantLabel(plantById(task.plantId));
    setTasks((current) =>
      current.map((candidate) =>
        candidate.id === taskId ? { ...candidate, doneAt } : candidate,
      ),
    );
    setAnnouncement(
      doneAt === undefined
        ? `${task.text}, ${label}: back on today's list.`
        : `${task.text}, ${label}: marked as done.`,
    );
    setFocusTarget({ id: doneAt === undefined ? markDoneId(taskId) : undoId(taskId) });
  };

  return (
    <div className="dynamic min-h-dvh bg-surface text-on-surface">
      <ThemeProvider config={themeConfig} />

      <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-10">
        <header className="flex items-baseline justify-between gap-4">
          <p className="text-headline-medium text-primary">Brindille</p>
          <p className="text-title-medium text-on-surface-variant">
            {SAMPLE_DAY}
          </p>
        </header>

        <div className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-16">
          <main className="min-w-0 space-y-10">
            <section aria-labelledby="today-title" className="space-y-2">
              <h1
                id="today-title"
                className="text-headline-large text-on-surface md:text-display-small"
              >
                {headline(open.length)}
              </h1>
              <p className="text-body-large text-on-surface-variant">
                {subline(open.length, done.length)}
              </p>
            </section>

            <section aria-labelledby="open-title" className="space-y-4">
              <h2 id="open-title" className="sr-only">
                To do today
              </h2>
              {open.length === 0 && (
                <p className="rounded-3xl bg-primary-container p-5 text-headline-small text-on-primary-container">
                  That is everything for today. Nice and easy.
                </p>
              )}
              <ul className="space-y-4">
                <Presence>
                  {open.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onDone={(id) => setDoneAt(id, 'just now')}
                      onUndo={(id) => setDoneAt(id, undefined)}
                    />
                  ))}
                </Presence>
              </ul>
            </section>

            {done.length > 0 && (
              <section aria-labelledby="done-title" className="space-y-4">
                <h2 id="done-title" className="text-headline-small text-primary">
                  Already done
                </h2>
                <ul className="space-y-4">
                  <Presence>
                    {done.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onDone={(id) => setDoneAt(id, 'just now')}
                        onUndo={(id) => setDoneAt(id, undefined)}
                      />
                    ))}
                  </Presence>
                </ul>
              </section>
            )}

            <section aria-labelledby="upcoming-title" className="space-y-2">
              <h2 id="upcoming-title" className="text-headline-small text-primary">
                Coming up
              </h2>
              <UpcomingList tasks={upcoming} />
            </section>
          </main>

          <aside aria-label="Your plants">
            <PlantsPanel />
          </aside>
        </div>
      </div>

      {/* A phone has no room for the button in the panel: the fab carries it. */}
      <div className="fixed bottom-4 right-4 md:hidden">
        {/* The add-plant screen is not built yet: the fab goes nowhere. */}
        <Fab
          label="Add a plant"
          icon={iAdd}
          variant="primaryContainer"
          size="medium"
          extended
        />
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

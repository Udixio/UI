import { useState } from 'react';
import { Tab, Tabs, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { INITIAL_JOBS, RIDERS, type Rider } from './data';
import { assign, takesRider } from './board';
import { Header } from './Header';
import { CountStrip } from './CountStrip';
import { JobBoard } from './JobBoard';
import { RiderBoard } from './RiderBoard';

type View = 'jobs' | 'riders';

const FIRST_USE = 'Jobs of the day. Late and problem first, then unassigned.';

export default function App() {
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>('jobs');
  const [message, setMessage] = useState(FIRST_USE);

  const selected = jobs.find((job) => job.id === selectedId) ?? null;

  const select = (id: string) =>
    setSelectedId((current) => (current === id ? null : id));

  const cancel = () => {
    setSelectedId(null);
    setView('jobs');
  };

  const assignTo = (rider: Rider) => {
    if (!selected || !takesRider(selected)) return;
    setJobs((current) => assign(current, selected.id, rider));
    setMessage(`${selected.id} assigned to ${rider.name}.`);
    setSelectedId(null);
    setView('jobs');
  };

  return (
    <div className="dynamic min-h-screen bg-surface font-neutral text-on-surface">
      <ThemeProvider config={themeConfig} />
      <Header />
      <main>
        <CountStrip jobs={jobs} />
        <p
          role="status"
          className="border-b border-outline px-3 py-2 text-body-medium"
        >
          {message}
        </p>

        <div className="xl:hidden">
          <Tabs
            variant="secondary"
            selectedTab={view === 'jobs' ? 0 : 1}
            onSelectedTabChange={(index) =>
              setView(index === 1 ? 'riders' : 'jobs')
            }
            className={{
              tabs: 'border-b-2 border-on-surface',
              indicator: 'rounded-none',
            }}
          >
            <Tab
              label="Jobs"
              className={{ tab: 'rounded-none', stateLayer: 'rounded-none' }}
            />
            <Tab
              label="Riders"
              className={{ tab: 'rounded-none', stateLayer: 'rounded-none' }}
            />
          </Tabs>
        </div>

        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_28rem] xl:items-start">
          <section
            aria-label="Job board"
            className={view === 'jobs' ? '' : 'hidden xl:block'}
          >
            <JobBoard
              jobs={jobs}
              selectedId={selectedId}
              onSelect={select}
              onAssign={() => setView('riders')}
            />
          </section>
          <section
            aria-label="Riders"
            className={`xl:border-l-2 xl:border-on-surface ${view === 'riders' ? '' : 'hidden xl:block'}`}
          >
            <RiderBoard
              riders={RIDERS}
              jobs={jobs}
              selected={selected}
              onAssign={assignTo}
              onCancel={cancel}
            />
          </section>
        </div>
      </main>
    </div>
  );
}

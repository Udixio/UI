import { ThemeProvider } from '@udixio/ui-react';
import { useMemo, useState } from 'react';
import themeConfig from '../theme.config';
import { assignJob, countJobs, sortJobs } from './board';
import { JOBS, RIDERS } from './data';
import { CountStrip } from './components/CountStrip';
import { Header } from './components/Header';
import { JobList } from './components/JobList';
import { JobTable } from './components/JobTable';
import { RiderTable } from './components/RiderTable';

const HINT = 'Select a job to assign a rider.';

export default function App() {
  const [jobs, setJobs] = useState(JOBS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState(HINT);

  const sorted = useMemo(() => sortJobs(jobs), [jobs]);
  const counts = useMemo(() => countJobs(jobs), [jobs]);
  const selected = jobs.find((job) => job.id === selectedId) ?? null;

  const select = (id: string) => {
    setSelectedId((current) => (current === id ? null : id));
    setMessage(HINT);
  };

  const assign = (riderName: string) => {
    if (selected === null) return;
    setJobs((current) => assignJob(current, selected.id, riderName));
    setMessage(`${selected.id} assigned to ${riderName}.`);
  };

  return (
    <div className="dynamic min-h-screen bg-surface text-on-surface text-body-medium">
      <ThemeProvider config={themeConfig} />
      <Header />
      <CountStrip counts={counts} />
      <p
        role="status"
        className="sticky top-0 z-10 min-h-7 border-b border-outline bg-surface px-4 py-1 text-body-medium lg:px-6"
      >
        {message}
      </p>
      <main className="grid lg:grid-cols-12">
        <section
          aria-labelledby="jobs-title"
          className="lg:col-span-9 lg:border-r lg:border-outline"
        >
          <h2
            id="jobs-title"
            className="px-4 pb-1 pt-3 text-title-medium lg:px-6"
          >
            Jobs
          </h2>
          <JobTable jobs={sorted} selectedId={selectedId} onSelect={select} />
          <JobList jobs={sorted} selectedId={selectedId} onSelect={select} />
        </section>
        <section
          id="riders"
          aria-labelledby="riders-title"
          className="border-t-2 border-on-surface lg:col-span-3 lg:border-t-0"
        >
          <h2 id="riders-title" className="px-4 pb-1 pt-3 text-title-medium">
            Riders
          </h2>
          <RiderTable
            riders={RIDERS}
            jobs={jobs}
            job={selected}
            onAssign={assign}
          />
        </section>
      </main>
    </div>
  );
}

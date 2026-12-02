import { useEffect, useMemo, useRef, useState } from 'react';
import { Tab, Tabs, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import {
  assignJob,
  isAssignable,
  sortJobs,
  stuckReason,
  type Job,
  type Rider,
} from './board';
import { boardMoment, initialJobs, riders } from './data';
import { CountStrip } from './CountStrip';
import { HeaderBand } from './HeaderBand';
import { JobRecords } from './JobRecords';
import { JobTable } from './JobTable';
import { RiderTable } from './RiderTable';
import { Figures, cx } from './ui';

const JOBS_TAB = 0;
const RIDERS_TAB = 1;

const strip =
  'flex min-h-9 items-center border-b border-outline px-2 py-1.5 text-body-medium';

function AssignPrompt({ job }: { job: Job | undefined }) {
  if (!job) return <>Select a job to assign a rider.</>;
  if (!isAssignable(job)) return <>{stuckReason(job)}</>;
  return (
    <span>
      Assign{' '}
      <Figures>
        <span className="font-bold">{job.id}</span>
      </Figures>
      . Deliver by <Figures>{job.deliverBy}</Figures>.
      {job.load === 'Cargo' && ' Cargo load.'}
    </span>
  );
}

export default function App() {
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<number | null>(JOBS_TAB);
  const [noticeTick, setNoticeTick] = useState(0);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  const board = useMemo(() => sortJobs(jobs), [jobs]);
  const selectedJob = jobs.find((job) => job.id === selectedId);

  useEffect(() => {
    if (noticeTick > 0) noticeRef.current?.focus();
  }, [noticeTick]);

  const select = (id: string) =>
    setSelectedId((current) => (current === id ? null : id));

  const assign = (rider: Rider) => {
    if (!selectedJob) return;
    setJobs((current) => assignJob(current, selectedJob.id, rider.name));
    setNotice(`${selectedJob.id} assigned to ${rider.name}.`);
    setSelectedId(null);
    setTab(JOBS_TAB);
    setNoticeTick((tick) => tick + 1);
  };

  return (
    <div className="dynamic min-h-screen bg-surface text-body-medium text-on-surface">
      <ThemeProvider config={themeConfig} />
      <HeaderBand moment={boardMoment} />
      <CountStrip jobs={jobs} />
      <div className="border-b border-outline lg:hidden">
        <Tabs
          selectedTab={tab}
          onSelectedTabChange={setTab}
          className={{ indicator: 'rounded-none' }}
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
      <main className="lg:grid lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section className={cx(tab !== JOBS_TAB && 'max-lg:hidden')}>
          <h2 className="sr-only">Jobs</h2>
          <p
            ref={noticeRef}
            tabIndex={-1}
            role="status"
            className={cx(strip, 'outline-none')}
          >
            {notice ??
              'Jobs of the day. Late and problem first, then unassigned.'}
          </p>
          <JobTable jobs={board} selectedId={selectedId} onSelect={select} />
          <JobRecords
            jobs={board}
            selectedId={selectedId}
            onSelect={select}
            onAssign={() => setTab(RIDERS_TAB)}
          />
        </section>
        <section
          className={cx(
            'lg:border-l lg:border-outline',
            tab !== RIDERS_TAB && 'max-lg:hidden',
          )}
        >
          <h2 className="sr-only">Riders</h2>
          <p className={strip}>
            <AssignPrompt job={selectedJob} />
          </p>
          <RiderTable
            riders={riders}
            jobs={jobs}
            selectedJob={selectedJob}
            onAssign={assign}
          />
        </section>
      </main>
    </div>
  );
}

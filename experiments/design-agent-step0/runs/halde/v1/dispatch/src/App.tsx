import { useMemo, useState } from 'react';
import { Button, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { Board } from './Board';
import { assignJob, groupJobs, initialJobs } from './board';
import type { RiderName } from './data';
import { Header, type Tally } from './Header';
import { Roster } from './Roster';

export default function App() {
  const [jobs, setJobs] = useState(initialJobs);
  const [rider, setRider] = useState<RiderName | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const assign = (id: string, to: RiderName | null) => {
    setJobs((current) => assignJob(current, id, to));
    setAnnouncement(to ? `${id} assigned to ${to}` : `${id} is unassigned`);
  };

  // A rider's filter narrows every job but the unassigned ones: those always stay in view.
  const groups = useMemo(
    () =>
      groupJobs(
        rider
          ? jobs.filter((job) => job.status === 'unassigned' || job.rider === rider)
          : jobs,
      ),
    [jobs, rider],
  );

  const count = (test: (status: (typeof jobs)[number]) => boolean) =>
    jobs.filter(test).length;
  const tallies: Tally[] = [
    {
      label: 'Unassigned',
      count: count((job) => job.status === 'unassigned'),
      urgent: true,
      href: '#section-unassigned',
    },
    {
      label: 'Late',
      count: count((job) => Boolean(job.late)),
      urgent: true,
      href: '#section-attention',
    },
    {
      label: 'Problem',
      count: count((job) => job.status === 'problem'),
      urgent: true,
      href: '#section-attention',
    },
    {
      label: 'Assigned',
      count: count((job) => job.status === 'assigned'),
      urgent: false,
      href: '#section-assigned',
    },
    {
      label: 'Picked up',
      count: count((job) => job.status === 'picked-up'),
      urgent: false,
      href: '#section-picked-up',
    },
    {
      label: 'Delivered',
      count: count((job) => job.status === 'delivered'),
      urgent: false,
      href: '#section-delivered',
    },
  ];

  return (
    <div className="dynamic min-h-dvh bg-surface text-on-surface">
      <ThemeProvider config={themeConfig} />
      <Header tallies={tallies} />
      <main className="pb-6">
        <Roster jobs={jobs} selected={rider} onSelect={setRider} />
        {rider && (
          <div className="mx-3 mt-3 flex items-center justify-between gap-3 border border-on-surface bg-surface-container-high px-2 py-1 lg:mx-4">
            <p className="text-body-medium">
              Showing <strong>{rider}</strong>&apos;s jobs, plus everything
              unassigned.
            </p>
            <Button
              label="Show all"
              variant="text"
              size="xSmall"
              className={{ button: 'rounded-none' }}
              shapeFeedback="none"
              onClick={() => setRider(null)}
            />
          </div>
        )}
        <div className="mx-3 mt-3 border-x border-b border-on-surface lg:mx-4">
          <Board groups={groups} jobs={jobs} onAssign={assign} />
        </div>
      </main>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

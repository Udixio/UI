import { SECTION_LABEL, SECTION_ORDER, type SectionId } from './board';
import type { Job, RiderName } from './data';
import { JobCard, JobRow, ROW_GRID } from './JobView';
import { Mono } from './marks';
import { useIsDesktop } from './useIsDesktop';

interface BoardProps {
  groups: Record<SectionId, Job[]>;
  jobs: readonly Job[];
  onAssign: (id: string, rider: RiderName | null) => void;
}

/** The band that opens a section: amber for what needs a rider, red for what is in trouble. */
const HEADER_CLASS: Record<SectionId, string> = {
  unassigned: 'bg-tertiary-container text-on-tertiary-container',
  attention: 'bg-error-container text-on-error-container',
  assigned: 'bg-surface-container-high text-on-surface',
  'picked-up': 'bg-surface-container-high text-on-surface',
  delivered: 'bg-surface-container-high text-on-surface-variant',
};

const COLUMNS = [
  'Job',
  'Service',
  'Zone',
  'Pickup',
  'Drop-off',
  'Ready',
  'By',
  'Min left',
  'Rider',
] as const;

const ColumnHeads = ({ visual }: { visual: boolean }) => (
  <div
    role="row"
    aria-hidden={visual ? true : undefined}
    className={
      visual
        ? `${ROW_GRID} border-l-4 border-l-transparent bg-inverse-surface px-2 py-1 text-inverse-on-surface`
        : 'sr-only'
    }
  >
    {COLUMNS.map((column) => (
      <span
        key={column}
        role="columnheader"
        className="text-label-small font-bold uppercase tracking-wider"
      >
        {column}
      </span>
    ))}
  </div>
);

const SectionBand = ({ id, count }: { id: SectionId; count: number }) => (
  <h2
    id={`section-${id}`}
    className={`flex items-center gap-3 border-y-2 border-on-surface px-2 py-1 ${HEADER_CLASS[id]}`}
  >
    <Mono className="text-headline-small">{count}</Mono>
    <span className="text-title-medium uppercase tracking-wider">
      {SECTION_LABEL[id]}
    </span>
  </h2>
);

export const Board = ({ groups, jobs, onAssign }: BoardProps) => {
  const isDesktop = useIsDesktop();
  const visible = SECTION_ORDER.filter(
    (id) => groups[id].length > 0 || id === 'unassigned',
  );

  return (
    <div>
      {isDesktop && <ColumnHeads visual />}
      {visible.map((id) => (
        <section key={id} aria-labelledby={`section-${id}`}>
          <SectionBand id={id} count={groups[id].length} />
          {groups[id].length === 0 ? (
            <p className="border-b border-outline-variant px-3 py-3 text-body-large">
              Every job has a rider.
            </p>
          ) : isDesktop ? (
            <div role="table" aria-labelledby={`section-${id}`}>
              <ColumnHeads visual={false} />
              {groups[id].map((job) => (
                <JobRow
                  key={job.id}
                  job={job}
                  jobs={jobs}
                  onAssign={onAssign}
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 p-3 md:grid-cols-2">
              {groups[id].map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  jobs={jobs}
                  onAssign={onAssign}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
};

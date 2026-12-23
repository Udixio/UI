import {
  JOBS,
  RIDERS,
  SAMPLE_TIME,
  type Job,
  type Rider,
  type RiderName,
} from './data';

export type SectionId =
  | 'unassigned'
  | 'attention'
  | 'assigned'
  | 'picked-up'
  | 'delivered';

/** Sections in reading order: what needs the dispatcher first, then the lifecycle. */
export const SECTION_ORDER: readonly SectionId[] = [
  'unassigned',
  'attention',
  'assigned',
  'picked-up',
  'delivered',
];

export const SECTION_LABEL: Record<SectionId, string> = {
  unassigned: 'Unassigned',
  attention: 'Late and problems',
  assigned: 'Assigned',
  'picked-up': 'Picked up',
  delivered: 'Delivered',
};

export const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const NOW = toMinutes(SAMPLE_TIME);

/** Minutes between now and the deliver-by time; negative once it has passed. */
export const minutesLeft = (job: Job): number => toMinutes(job.deliverBy) - NOW;

export const sectionOf = (job: Job): SectionId => {
  if (job.status === 'problem' || job.late) return 'attention';
  return job.status;
};

const byDeliverBy = (a: Job, b: Job) =>
  toMinutes(a.deliverBy) - toMinutes(b.deliverBy) || a.id.localeCompare(b.id);

const byDeliveredLast = (a: Job, b: Job) =>
  toMinutes(b.deliveredAt ?? '00:00') - toMinutes(a.deliveredAt ?? '00:00');

export const groupJobs = (
  jobs: readonly Job[],
): Record<SectionId, Job[]> => {
  const groups: Record<SectionId, Job[]> = {
    unassigned: [],
    attention: [],
    assigned: [],
    'picked-up': [],
    delivered: [],
  };
  for (const job of jobs) groups[sectionOf(job)].push(job);
  for (const id of SECTION_ORDER) {
    groups[id].sort(id === 'delivered' ? byDeliveredLast : byDeliverBy);
  }
  return groups;
};

/** A job counts as open until it is delivered. */
export const openJobsOf = (jobs: readonly Job[], rider: RiderName): number =>
  jobs.filter((job) => job.rider === rider && job.status !== 'delivered')
    .length;

/** A rider can take a job unless they are off, or the load is cargo and the bike is not. */
export const canTake = (rider: Rider, job: Job): boolean =>
  rider.state !== 'off' && (job.load !== 'Cargo' || rider.bike === 'Cargo');

/** Riders able to take a job, least loaded first. */
export const eligibleRiders = (job: Job, jobs: readonly Job[]): Rider[] =>
  RIDERS.filter((rider) => canTake(rider, job)).sort(
    (a, b) => openJobsOf(jobs, a.name) - openJobsOf(jobs, b.name),
  );

export const initialJobs = (): Job[] => JOBS.map((job) => ({ ...job }));

export const assignJob = (
  jobs: readonly Job[],
  id: string,
  rider: RiderName | null,
): Job[] =>
  jobs.map((job) =>
    job.id === id
      ? { ...job, rider, status: rider ? 'assigned' : 'unassigned' }
      : job,
  );

export const stateLabel = (rider: Rider, open: number): string => {
  switch (rider.state) {
    case 'break':
      return `Break until ${rider.breakUntil}`;
    case 'off':
      return 'Off today';
    case 'free':
      return open > 0 ? 'On a job' : 'Free';
    default:
      return 'On a job';
  }
};

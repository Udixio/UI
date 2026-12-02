import type { Job, JobState, Rider } from './data';

/** Order of the groups on the board, top first. */
const GROUP_ORDER: Record<JobState, number> = {
  late: 0,
  problem: 0,
  unassigned: 1,
  assigned: 2,
  'picked-up': 2,
  delivered: 3,
};

export const groupOf = (job: Job): number => GROUP_ORDER[job.state];

/** Groups first, then deliver-by, earliest first. Does not change its input. */
export function sortJobs(jobs: readonly Job[]): Job[] {
  return [...jobs].sort(
    (a, b) => groupOf(a) - groupOf(b) || a.deliverBy.localeCompare(b.deliverBy),
  );
}

export interface BoardCounts {
  unassigned: number;
  late: number;
  problem: number;
}

export function countJobs(jobs: readonly Job[]): BoardCounts {
  const count = (state: JobState) =>
    jobs.filter((job) => job.state === state).length;
  return {
    unassigned: count('unassigned'),
    late: count('late'),
    problem: count('problem'),
  };
}

/** The state of a job as the board writes it. */
export function stateLabel(job: Job): string {
  switch (job.state) {
    case 'unassigned':
      return 'Unassigned';
    case 'assigned':
      return 'Assigned';
    case 'picked-up':
      return 'Picked up';
    case 'late':
      return 'Picked up, late';
    case 'problem':
      return `Problem: ${job.problem}`;
    case 'delivered':
      return `Delivered ${job.deliveredAt}`;
  }
}

/** The state of a job as a short phrase for a sentence. */
export function stateSentence(job: Job): string {
  switch (job.state) {
    case 'unassigned':
      return 'unassigned';
    case 'assigned':
      return 'assigned';
    case 'picked-up':
    case 'late':
      return 'picked up';
    case 'problem':
      return 'a problem';
    case 'delivered':
      return 'delivered';
  }
}

/** A job whose rider can still be chosen: nobody has picked it up. */
export const isAssignable = (job: Job): boolean =>
  job.state === 'unassigned' || job.state === 'assigned';

/** A job is open while it is neither unassigned nor delivered. */
const isOpenFor = (job: Job, rider: Rider): boolean =>
  job.rider === rider.name && job.state !== 'delivered';

export const openJobsOf = (jobs: readonly Job[], rider: Rider): number =>
  jobs.filter((job) => isOpenFor(job, rider)).length;

/** The state of a rider as the board writes it. */
export function riderStateLabel(rider: Rider, jobs: readonly Job[]): string {
  switch (rider.baseState) {
    case 'Break':
      return `Break until ${rider.breakUntil}`;
    case 'Off':
      return 'Off today';
    default:
      return openJobsOf(jobs, rider) > 0 ? 'On a job' : 'Free';
  }
}

/** A rider on a break or off today takes no job. */
export const canWork = (rider: Rider): boolean =>
  rider.baseState !== 'Break' && rider.baseState !== 'Off';

export type AssignRefusal = 'cargo-bike' | 'already-assigned';

/** Why a rider cannot take the job, or null when the rider can. */
export function assignRefusal(job: Job, rider: Rider): AssignRefusal | null {
  if (job.rider === rider.name) return 'already-assigned';
  if (job.load === 'Cargo' && rider.bike !== 'Cargo') {
    return 'cargo-bike';
  }
  return null;
}

export const REFUSAL_TEXT: Record<AssignRefusal, string> = {
  'cargo-bike': 'Cargo job. Needs a cargo bike.',
  'already-assigned': 'Already assigned.',
};

/** Puts a rider on a job. An unassigned job becomes assigned. */
export function assignJob(
  jobs: readonly Job[],
  jobId: string,
  riderName: string,
): Job[] {
  return jobs.map((job) =>
    job.id === jobId
      ? {
          ...job,
          rider: riderName,
          state: job.state === 'unassigned' ? 'assigned' : job.state,
        }
      : job,
  );
}

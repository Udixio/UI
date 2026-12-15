import type { Job, Rider } from './data';

/** Sort groups of the board: late and problem, unassigned, in progress, delivered. */
const GROUP_ORDER: Record<Job['state']['kind'], number> = {
  late: 0,
  problem: 0,
  unassigned: 1,
  assigned: 2,
  'picked-up': 2,
  delivered: 3,
};

export const groupOf = (job: Job): number => GROUP_ORDER[job.state.kind];

export function sortJobs(jobs: readonly Job[]): Job[] {
  return [...jobs].sort(
    (a, b) =>
      groupOf(a) - groupOf(b) ||
      a.deliverBy.localeCompare(b.deliverBy) ||
      a.id.localeCompare(b.id),
  );
}

/** True when the job is the last one of its sort group, where a firmer rule is drawn. */
export function endsGroup(sorted: readonly Job[], index: number): boolean {
  const next = sorted[index + 1];
  return !next || groupOf(next) !== groupOf(sorted[index]);
}

export function stateLabel(job: Job): string {
  switch (job.state.kind) {
    case 'unassigned':
      return 'Unassigned';
    case 'assigned':
      return 'Assigned';
    case 'picked-up':
      return 'Picked up';
    case 'late':
      return 'Picked up, late';
    case 'problem':
      return `Problem: ${job.state.reason}`;
    case 'delivered':
      return `Delivered ${job.state.at}`;
  }
}

export function counts(jobs: readonly Job[]) {
  const of = (kind: Job['state']['kind']) =>
    jobs.filter((job) => job.state.kind === kind).length;
  return {
    unassigned: of('unassigned'),
    late: of('late'),
    problem: of('problem'),
  };
}

export const openJobsOf = (rider: Rider, jobs: readonly Job[]): number =>
  jobs.filter(
    (job) => job.rider === rider.name && job.state.kind !== 'delivered',
  ).length;

/** A job takes a rider while it is unassigned or assigned but not yet picked up. */
export const takesRider = (job: Job): boolean =>
  job.state.kind === 'unassigned' || job.state.kind === 'assigned';

export type Offer =
  | { kind: 'none' }
  | { kind: 'blocked'; reason: string }
  | { kind: 'open' };

export const CARGO_REASON = 'Cargo goes to a rider on a cargo bike.';

/** What the rider row offers for the selected job. */
export function offerFor(job: Job, rider: Rider): Offer {
  if (rider.status.kind === 'off' || rider.status.kind === 'break') {
    return { kind: 'none' };
  }
  if (job.rider === rider.name) {
    return { kind: 'blocked', reason: 'Already on this job.' };
  }
  if (job.load === 'Cargo' && rider.bike !== 'Cargo') {
    return { kind: 'blocked', reason: CARGO_REASON };
  }
  return { kind: 'open' };
}

export function assign(
  jobs: readonly Job[],
  id: string,
  rider: Rider,
): Job[] {
  return jobs.map((job) =>
    job.id === id
      ? { ...job, state: { kind: 'assigned' }, rider: rider.name }
      : job,
  );
}

export function riderStatusLabel(rider: Rider): string {
  switch (rider.status.kind) {
    case 'on-job':
      return 'On a job';
    case 'free':
      return 'Free';
    case 'break':
      return `Break until ${rider.status.until}`;
    case 'off':
      return 'Off today';
  }
}

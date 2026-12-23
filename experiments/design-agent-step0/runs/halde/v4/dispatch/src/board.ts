export type Zone = 'A' | 'B' | 'C';
export type Service = 'Standard' | 'Express';
export type Load = 'Envelope' | 'Box' | 'Cargo';
export type Bike = 'Standard' | 'Cargo';

export type JobState =
  | { kind: 'unassigned' }
  | { kind: 'assigned' }
  | { kind: 'picked-up' }
  | { kind: 'late' }
  | { kind: 'problem'; detail: string }
  | { kind: 'delivered'; at: string };

export interface Place {
  business: string;
  street: string;
}

export interface Job {
  id: string;
  state: JobState;
  service: Service;
  load: Load;
  pickup: Place;
  dropOff: Place;
  zone: Zone;
  readyFrom: string;
  deliverBy: string;
  rider: string | null;
}

export type Availability =
  { kind: 'working' } | { kind: 'break'; until: string } | { kind: 'off' };

export interface Rider {
  name: string;
  availability: Availability;
  bike: Bike;
}

/** How a state is drawn: alert is red, unassigned is amber, plain is outlined. */
export type Tone = 'alert' | 'unassigned' | 'plain';

export function stateTone(state: JobState): Tone {
  if (state.kind === 'late' || state.kind === 'problem') return 'alert';
  if (state.kind === 'unassigned') return 'unassigned';
  return 'plain';
}

/** Late and problem first, then unassigned, then in progress, then delivered. */
export function groupRank(job: Job): number {
  switch (job.state.kind) {
    case 'late':
    case 'problem':
      return 0;
    case 'unassigned':
      return 1;
    case 'assigned':
    case 'picked-up':
      return 2;
    case 'delivered':
      return 3;
  }
}

export function sortJobs(jobs: readonly Job[]): Job[] {
  return [...jobs].sort(
    (a, b) =>
      groupRank(a) - groupRank(b) ||
      a.deliverBy.localeCompare(b.deliverBy) ||
      a.id.localeCompare(b.id),
  );
}

export function countBoard(jobs: readonly Job[]) {
  const count = (kind: JobState['kind']) =>
    jobs.filter((job) => job.state.kind === kind).length;
  return {
    unassigned: count('unassigned'),
    late: count('late'),
    problem: count('problem'),
  };
}

export function openJobs(jobs: readonly Job[], rider: Rider): number {
  return jobs.filter(
    (job) => job.rider === rider.name && job.state.kind !== 'delivered',
  ).length;
}

export function riderStateLabel(rider: Rider, open: number): string {
  switch (rider.availability.kind) {
    case 'break':
      return `Break until ${rider.availability.until}`;
    case 'off':
      return 'Off today';
    case 'working':
      return open > 0 ? 'On a job' : 'Free';
  }
}

/** A job can be given to a rider until it has been picked up. */
export function isAssignable(job: Job): boolean {
  return job.state.kind === 'unassigned' || job.state.kind === 'assigned';
}

export type Eligibility =
  | { kind: 'unavailable' }
  | { kind: 'already' }
  | { kind: 'cargo-only' }
  | { kind: 'ok' };

export function eligibility(rider: Rider, job: Job): Eligibility {
  if (rider.availability.kind !== 'working') return { kind: 'unavailable' };
  if (job.rider === rider.name) return { kind: 'already' };
  if (job.load === 'Cargo' && rider.bike !== 'Cargo') {
    return { kind: 'cargo-only' };
  }
  return { kind: 'ok' };
}

export function assignJob(
  jobs: readonly Job[],
  jobId: string,
  riderName: string,
): Job[] {
  return jobs.map((job) =>
    job.id === jobId
      ? { ...job, rider: riderName, state: { kind: 'assigned' } }
      : job,
  );
}

/** One line saying why a selected job has no Assign. */
export function stuckReason(job: Job): string {
  switch (job.state.kind) {
    case 'delivered':
      return `${job.id} is delivered. Nothing to assign.`;
    case 'problem':
      return `${job.id} has a problem. It stays with ${job.rider}.`;
    default:
      return `${job.id} is picked up. It stays with ${job.rider}.`;
  }
}

import type { Job } from '../data';

export const isAlert = (job: Job): boolean =>
  job.state === 'late' || job.state === 'problem';

/** Fill and ink of a whole job line: red for late and problem, muted when delivered. */
export function jobTone(job: Job, selected: boolean): string {
  if (isAlert(job)) return 'bg-error-container text-on-error-container';
  if (job.state === 'delivered') {
    return `text-on-surface-variant ${selected ? 'bg-surface-container-lowest' : ''}`.trim();
  }
  return selected ? 'bg-surface-container-lowest' : '';
}

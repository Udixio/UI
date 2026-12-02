import type { ReactNode } from 'react';
import { stateTone, type Job, type JobState, type Tone } from './board';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** Every Udixio button part that draws a corner is squared and flat. */
export const squareButton = {
  button: 'rounded-none shadow-none',
  stateLayer: 'rounded-none',
};

const toneClasses: Record<Tone, string> = {
  alert: 'border-on-surface bg-error-container text-on-error-container',
  unassigned:
    'border-on-surface bg-tertiary-container text-on-tertiary-container',
  plain: 'border-outline',
};

/** A square box with its state written in it. */
export function StatusBox({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-block border px-1.5 py-0.5 text-label-medium uppercase',
        toneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}

function Figure({ children }: { children: ReactNode }) {
  return <span className="font-expressive">{children}</span>;
}

export function StateText({ state }: { state: JobState }) {
  switch (state.kind) {
    case 'unassigned':
      return <>Unassigned</>;
    case 'assigned':
      return <>Assigned</>;
    case 'picked-up':
      return <>Picked up</>;
    case 'late':
      return <>Picked up, late</>;
    case 'problem':
      return <>Problem: {state.detail}</>;
    case 'delivered':
      return (
        <>
          Delivered <Figure>{state.at}</Figure>
        </>
      );
  }
}

export function JobStateBox({ job }: { job: Job }) {
  return (
    <StatusBox tone={stateTone(job.state)}>
      <StateText state={job.state} />
    </StatusBox>
  );
}

export function isAlert(job: Job): boolean {
  return stateTone(job.state) === 'alert';
}

/** A late or problem row is filled across the whole line; a delivered row is grey ink. */
export function rowTone(job: Job): string {
  if (isAlert(job)) return 'bg-error-container text-on-error-container';
  if (job.state.kind === 'delivered') return 'text-on-surface-variant';
  return '';
}

/** The 2px primary rule at the left of the selected job, kept transparent otherwise. */
export function selectionRule(selected: boolean): string {
  return selected
    ? 'border-l-2 border-l-primary'
    : 'border-l-2 border-l-transparent';
}

export function jobButtonClasses(job: Job): string {
  return cx(
    'block w-full px-2 py-1.5 text-left font-bold state-layer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
    isAlert(job) ? 'state-on-error-container' : 'state-on-surface',
  );
}

const headerBase =
  'border-b-2 border-on-surface py-1.5 text-label-medium font-medium uppercase';

export const headerCell = cx(headerBase, 'whitespace-nowrap px-2');

export const riderHeaderCell = cx(headerBase, 'px-1.5 lg:px-2');

export function Figures({ children }: { children: ReactNode }) {
  return <span className="font-expressive tabular-nums">{children}</span>;
}

export function Unassigned() {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">none</span>
    </>
  );
}

import type { Job } from './data';
import { counts } from './board';

/** One ruled line: how many jobs need the dispatcher right now. */
export function CountStrip({ jobs }: { jobs: readonly Job[] }) {
  const c = counts(jobs);
  const items = [
    { n: c.unassigned, word: 'unassigned' },
    { n: c.late, word: 'late' },
    { n: c.problem, word: 'problem' },
  ];
  return (
    <ul className="grid grid-cols-3 border-b-2 border-on-surface">
      {items.map(({ n, word }) => (
        <li
          key={word}
          className="flex items-baseline gap-2 border-r border-outline px-3 py-2 last:border-r-0"
        >
          <span className="text-headline-medium">{n}</span>
          <span className="text-title-small">{word}</span>
        </li>
      ))}
    </ul>
  );
}

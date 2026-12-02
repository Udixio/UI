import { countBoard, type Job, type Tone } from './board';
import { StatusBox } from './ui';

export function CountStrip({ jobs }: { jobs: readonly Job[] }) {
  const counts = countBoard(jobs);
  const cells: Array<{ count: number; word: string; tone: Tone }> = [
    { count: counts.unassigned, word: 'Unassigned', tone: 'unassigned' },
    { count: counts.late, word: 'Late', tone: 'alert' },
    { count: counts.problem, word: 'Problem', tone: 'alert' },
  ];
  return (
    <ul
      aria-label="Jobs needing attention"
      className="grid grid-cols-3 border-b-2 border-on-surface lg:flex"
    >
      {cells.map(({ count, word, tone }) => (
        <li
          key={word}
          className="flex items-center gap-1.5 border-r border-outline px-2 py-1.5 lg:min-w-48 lg:gap-2 lg:px-3"
        >
          <span className="font-expressive text-headline-medium tabular-nums">
            {count}
          </span>
          <StatusBox tone={count > 0 ? tone : 'plain'}>{word}</StatusBox>
        </li>
      ))}
    </ul>
  );
}

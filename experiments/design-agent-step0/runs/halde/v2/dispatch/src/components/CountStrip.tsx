import type { BoardCounts } from '../board';
import { Fig } from './Fig';

interface Count {
  key: keyof BoardCounts;
  word: string;
  /** Fill of the figure while the count is above zero. */
  tone: string;
}

const COUNTS: readonly Count[] = [
  {
    key: 'unassigned',
    word: 'Unassigned',
    tone: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    key: 'late',
    word: 'Late',
    tone: 'bg-error-container text-on-error-container',
  },
  {
    key: 'problem',
    word: 'Problem',
    tone: 'bg-error-container text-on-error-container',
  },
];

/** One ruled line: what needs the dispatcher now, as three figures. */
export function CountStrip({ counts }: { counts: BoardCounts }) {
  return (
    <section
      aria-label="Counts"
      className="grid grid-cols-3 border-b-2 border-on-surface lg:flex"
    >
      {COUNTS.map(({ key, word, tone }, index) => (
        <p
          key={key}
          className={`flex flex-col items-start gap-1 border-outline px-4 py-2 lg:flex-row lg:items-center lg:gap-3 lg:pr-12 ${
            index === 0 ? 'lg:pl-6' : 'border-l'
          }`}
        >
          <Fig
            className={`min-w-[2ch] px-1.5 text-right text-headline-medium ${counts[key] > 0 ? tone : ''}`}
          >
            {counts[key]}
          </Fig>
          <span className="text-title-medium">{word}</span>
        </p>
      ))}
    </section>
  );
}

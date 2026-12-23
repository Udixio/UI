import { Card, Checkbox } from '@udixio/ui-react';
import { fullName, type Care } from './care';

type CareLabelProps = {
  care: Care;
  onDone: (done: boolean) => void;
};

/**
 * The care label: the one repeated unit of the screen. Clay when the item is waiting
 * since a day before, the paper surface otherwise.
 */
export function CareLabel({ care, onDone }: CareLabelProps) {
  const late = care.state === 'late';
  const titleId = `${care.id}-title`;
  const checkId = `${care.id}-done`;

  return (
    <Card variant="filled" className="overflow-hidden">
      <div
        className={
          late
            ? 'flex flex-col gap-1 bg-tertiary-container p-5 text-on-tertiary-container'
            : 'flex flex-col gap-1 p-5 text-on-surface'
        }
      >
        <h3 id={titleId} className="text-title-md">
          {fullName(care)}
        </h3>
        <p
          className={
            late
              ? 'text-label-md text-on-tertiary-container'
              : 'text-label-md text-on-surface-variant'
          }
        >
          {care.place}
        </p>
        <p className="mt-3 font-expressive text-headline-sm">{care.handLine}</p>
        {care.handNote && <p className="text-body-lg">{care.handNote}</p>}
        {care.dueNote && <p className="text-body-md">{care.dueNote}</p>}
        <div className="mt-4 flex items-center justify-end gap-3">
          <label htmlFor={checkId} className="text-body-lg">
            Done
          </label>
          <Checkbox
            id={checkId}
            checked={false}
            aria-describedby={titleId}
            onCheckedChange={onDone}
          />
        </div>
      </div>
    </Card>
  );
}

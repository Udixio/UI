import { Card, Checkbox } from '@udixio/ui-react';
import type { Task } from './tasks';

type CareLabelProps = {
  task: Task;
  onDone: (id: string) => void;
};

/** One care label: the plant, where it lives, what to do, and a way to mark it done. */
export function CareLabel({ task, onDone }: CareLabelProps) {
  const late = task.dueNote !== undefined;
  const checkboxId = `done-${task.id}`;

  return (
    <Card
      variant="filled"
      className={
        late
          ? 'flex flex-col gap-1 p-5 bg-tertiary-container text-on-tertiary-container'
          : 'flex flex-col gap-1 p-5 bg-surface-container text-on-surface'
      }
    >
      <p className="text-title-medium">
        {task.plant}
        {task.nickname ? ` “${task.nickname}”` : null}
      </p>
      <p
        className={
          late
            ? 'text-label-medium text-on-tertiary-container'
            : 'text-label-medium text-on-surface-variant'
        }
      >
        {task.place}
      </p>
      <p className="mt-2 text-headline-small">{task.instruction}</p>
      {task.dueNote ? <p className="text-body-medium">{task.dueNote}</p> : null}
      <div className="mt-3 flex items-center gap-1 self-end">
        <Checkbox
          id={checkboxId}
          checked={false}
          onCheckedChange={() => onDone(task.id)}
        />
        <label htmlFor={checkboxId} className="pe-2 text-body-large">
          Done
        </label>
      </div>
    </Card>
  );
}

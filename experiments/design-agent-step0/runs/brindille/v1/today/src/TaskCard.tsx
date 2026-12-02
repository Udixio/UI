import { Button, Card, Icon, Motion } from '@udixio/ui-react';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iUndo } from '@udixio/icons-rounded-400/undo';
import { plantById, plantLabel, taskIcons, type Task } from './data';

export const markDoneId = (taskId: string) => `mark-done-${taskId}`;
export const undoId = (taskId: string) => `undo-${taskId}`;

interface TaskCardProps {
  task: Task;
  onDone: (taskId: string) => void;
  onUndo: (taskId: string) => void;
}

/**
 * One task as a care label: the plant's name in a hand, where it lives, then
 * what to do in plain type. A late task is said kindly, in the warm tertiary
 * tone, never in the error colour.
 */
export function TaskCard({ task, onDone, onUndo }: TaskCardProps) {
  const plant = plantById(task.plantId);
  const done = task.doneAt !== undefined;
  const late = task.when === 'late' && !done;
  const label = plantLabel(plant);

  return (
    <Motion as="li" name="cascade reflow">
      <Card
        variant={done ? 'outlined' : 'filled'}
        className="flex flex-col gap-4 p-4 md:p-5"
      >
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className={
              done
                ? 'flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container'
                : 'flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container'
            }
          >
            <Icon icon={done ? iCheck : taskIcons[task.kind]} className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-headline-small text-primary">{label}</h3>
            <p className="text-body-medium text-on-surface-variant">
              {plant.where}
            </p>
          </div>
        </div>

        <p className="text-title-large font-medium text-on-surface">
          {task.text}
        </p>

        {late && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="rounded-full bg-tertiary-container px-3 py-1 text-label-large text-on-tertiary-container">
              Was due {task.dayLabel}
            </span>
            <span className="text-headline-small text-tertiary">
              A day late, that happens.
            </span>
          </p>
        )}

        {done ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-title-medium text-primary">
              Done {task.doneAt === 'just now' ? 'just now' : `at ${task.doneAt}`}
            </p>
            <Button
              id={undoId(task.id)}
              variant="text"
              icon={iUndo}
              label="Undo"
              aria-label={`Undo: ${task.text}, ${label}`}
              onClick={() => onUndo(task.id)}
            />
          </div>
        ) : (
          <div className="flex justify-end">
            <Button
              id={markDoneId(task.id)}
              variant="filled"
              size="large"
              icon={iCheck}
              label="Mark done"
              aria-label={`Mark done: ${task.text}, ${label}`}
              onClick={() => onDone(task.id)}
            />
          </div>
        )}
      </Card>
    </Motion>
  );
}

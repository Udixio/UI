import { Divider } from '@udixio/ui-react';
import { plantById, plantLabel, type Task } from './data';

/** The tasks that are not due today: a quiet list, a day then what to do. */
export function UpcomingList({ tasks }: { tasks: Task[] }) {
  return (
    <ul>
      {tasks.map((task, index) => {
        const plant = plantById(task.plantId);
        return (
          <li key={task.id}>
            {index > 0 && <Divider />}
            <div className="grid gap-x-6 py-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <p className="text-title-medium text-on-surface-variant">
                {task.dayLabel}
              </p>
              <p className="text-title-medium text-on-surface">
                {plantLabel(plant)}
                <span className="font-normal text-on-surface-variant">
                  {' · '}
                  {task.text}
                </span>
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

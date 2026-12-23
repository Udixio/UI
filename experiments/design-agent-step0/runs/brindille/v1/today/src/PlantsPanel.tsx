import { Button, Card, Divider } from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { plantLabel, plants } from './data';

/** The owner's plants, and the way to add one. */
export function PlantsPanel() {
  return (
    <Card variant="outlined" className="p-4 md:p-5">
      <h2 className="text-headline-small text-primary">Your plants</h2>
      <ul className="mt-2">
        {plants.map((plant, index) => (
          <li key={plant.id}>
            {index > 0 && <Divider />}
            <div className="py-3">
              <p className="text-title-medium text-on-surface">
                {plantLabel(plant)}
              </p>
              <p className="text-body-medium text-on-surface-variant">
                {plant.where}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {/* The add-plant screen is not built yet: the button goes nowhere. */}
      <div className="mt-2 hidden md:block">
        <Button variant="tonal" icon={iAdd} label="Add a plant" />
      </div>
    </Card>
  );
}

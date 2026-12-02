import { Card } from '@udixio/ui-react';

type CareLabelProps = {
  plant: string;
  place: string;
  instruction: string;
  date: string;
};

/** The care label: Brindille's signature, the hand-written tag tied to a plant. */
export function CareLabel({ plant, place, instruction, date }: CareLabelProps) {
  return (
    <Card
      variant="filled"
      className="flex flex-col gap-2 p-5 text-on-surface sm:p-6"
    >
      <div className="flex flex-col">
        <p className="text-title-medium">{plant}</p>
        {place ? (
          <p className="text-label-medium text-on-surface-variant">{place}</p>
        ) : null}
      </div>
      <p className="text-headline-small">{instruction}</p>
      <p className="text-body-large">{date}</p>
    </Card>
  );
}

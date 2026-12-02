import { Button } from '@udixio/ui-react';
import { squareButton } from './ui';

export function HeaderBand({ moment }: { moment: string }) {
  return (
    <header className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 bg-inverse-surface px-3 py-2 text-inverse-on-surface lg:px-4">
      <h1 className="font-expressive text-headline-small">
        Halde<span className="sr-only"> dispatch board</span>
      </h1>
      <p className="font-expressive text-label-large lg:text-body-large">
        {moment}
      </p>
      <nav aria-label="Main">
        <Button
          label="New delivery"
          variant="filled"
          shape="squared"
          shapeFeedback="none"
          className={squareButton}
        />
      </nav>
    </header>
  );
}

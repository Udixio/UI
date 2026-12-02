import { Button } from '@udixio/ui-react';
import { BOARD_DAY, BOARD_TIME } from './data';
import { flatButton } from './flat';

/** The black header band: the name, the board's moment, the one main action. */
export function Header() {
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 bg-inverse-surface px-3 py-2 text-inverse-on-surface">
      <h1 className="text-title-large">
        <span className="font-expressive">Halde</span>
        <span className="sr-only"> dispatch board</span>
      </h1>
      <p className="text-body-medium">
        <span className="font-expressive">
          {BOARD_DAY} {BOARD_TIME}
        </span>
      </p>
      <div className="justify-self-end">
        <Button
          label="New delivery"
          variant="filled"
          {...flatButton}
          size="small"
          stateColor="inverse-surface"
          className={{
            button: 'rounded-none bg-inverse-primary text-inverse-surface',
            stateLayer: 'rounded-none',
          }}
        />
      </div>
    </header>
  );
}

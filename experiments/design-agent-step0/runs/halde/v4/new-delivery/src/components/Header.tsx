import { Button } from '@udixio/ui-react';

/** The black band: the name at the left, the way back to the board at the right. */
export function Header() {
  return (
    <header className="bg-inverse-surface text-inverse-on-surface">
      <div className="flex items-center justify-between gap-3 px-4 py-2 lg:px-6">
        <span className="font-expressive text-headline-small font-bold">Halde</span>
        <nav aria-label="Main">
          <Button
            label="Back to the board"
            variant="outlined"
            shape="squared"
            shapeFeedback="none"
            size="small"
            stateColor="inverse-primary"
            className={{
              button: 'rounded-none border-inverse-primary text-inverse-primary focus-visible:border-inverse-on-surface',
              label: 'text-inverse-primary',
              stateLayer: 'rounded-none',
              touchTarget: 'rounded-none',
            }}
          />
        </nav>
      </div>
    </header>
  );
}

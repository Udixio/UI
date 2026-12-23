import { BOARD_MOMENT } from '../data';
import { SquareButton } from './SquareButton';

/** The black band: the name, the board's moment, the only navigation. */
export function Header() {
  return (
    <header className="bg-inverse-surface text-inverse-on-surface">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-2 lg:grid-cols-[1fr_auto_1fr] lg:px-6">
        <span className="text-headline-small">Halde</span>
        <span className="col-span-2 row-start-2 font-expressive text-body-large lg:col-span-1 lg:col-start-2 lg:row-start-1">
          {BOARD_MOMENT.date} {BOARD_MOMENT.time}
        </span>
        <nav
          aria-label="Board"
          className="dark col-start-2 row-start-1 justify-self-end lg:col-start-3"
        >
          <SquareButton label="New delivery" variant="filled" ringOnInk />
        </nav>
      </div>
    </header>
  );
}

import {
  createContext,
  type PointerEvent,
  type ReactNode,
  useContext,
  useRef,
  useState,
} from 'react';
import {
  Badge,
  Button,
  Chip,
  Fab,
  Icon,
  IconButton,
  ProgressIndicator,
  Radio,
  RadioGroup,
  Search,
  Select,
  Slider,
  SplitButton,
  Switch,
  Tab,
  Tabs,
  TextField,
  Toolbar,
  Tooltip,
} from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iContentCopy } from '@udixio/icons-rounded-400/content_copy';
import { iEdit } from '@udixio/icons-rounded-400/edit';
import { iExplore } from '@udixio/icons-rounded-400/explore';
import { iFavorite } from '@udixio/icons-rounded-400/favorite';
import { iFavoriteFilled } from '@udixio/icons-rounded-400/filled/favorite';
import { iNotifications } from '@udixio/icons-rounded-400/notifications';
import { iRedo } from '@udixio/icons-rounded-400/redo';
import { iShare } from '@udixio/icons-rounded-400/share';
import { iToggleOn } from '@udixio/icons-rounded-400/toggle_on';
import { iTouchApp } from '@udixio/icons-rounded-400/touch_app';
import { iUndo } from '@udixio/icons-rounded-400/undo';
import { still } from './look';

/** The families that the reader goes through, in the order of the dock. */
export const KINDS = [
  { id: 'act', label: 'Act', words: 'to act', icon: iTouchApp },
  { id: 'choose', label: 'Choose', words: 'to choose', icon: iToggleOn },
  { id: 'write', label: 'Write', words: 'to write', icon: iEdit },
  { id: 'move', label: 'Get around', words: 'to get around', icon: iExplore },
  {
    id: 'tell',
    label: 'Keep informed',
    words: 'to keep people informed',
    icon: iNotifications,
  },
] as const;
export type Kind = (typeof KINDS)[number]['id'];
/** How much larger than in an app a piece is drawn, for it to fill its place on the card. */
const ENLARGE = {
  /** A piece that measures itself: it is given the room, not a zoom. */
  none: '',
  field: 'lg:[zoom:1.55]',
  control: 'lg:[zoom:2] max-lg:[zoom:1.15]',
  mark: 'lg:[zoom:2.7] max-lg:[zoom:1.5]',
} as const;

/** Whether the components of a family are there, or only their names. */
const Live = createContext(false);

/** One component at work, over its name. The name opens its page. */
function Piece({
  of,
  page,
  wide = false,
  as = 'field',
  children,
}: {
  of: string;
  page: string;
  wide?: boolean;
  as?: keyof typeof ENLARGE;
  children: ReactNode;
}) {
  const live = useContext(Live);
  return (
    <div
      className={`flex min-h-0 min-w-0 flex-col items-center justify-center gap-[2.4cqh] ${wide ? 'col-span-2' : ''}`}
    >
      {live && (
        <div
          className={`flex w-full items-center justify-center ${ENLARGE[as]}`}
        >
          {children}
        </div>
      )}
      <a
        href={`/components/${page}/overview`}
        className="rounded-lg px-2 py-0.5 text-label-large text-on-surface-variant underline-offset-4 outline-current hover:underline focus-visible:outline-2 lg:text-title-medium"
      >
        {of}
      </a>
    </div>
  );
}

function Act() {
  return (
    <>
      <Piece as="control" of="Button" page="button">
        <Button label="Save" size="medium" />
      </Piece>
      <Piece as="control" of="SplitButton" page="split-button">
        <SplitButton
          label="Publish"
          menuLabel="More ways to publish"
          variant="tonal"
          actions={[
            { id: 'later', label: 'Schedule' },
            { id: 'draft', label: 'Save as a draft' },
          ]}
        />
      </Piece>
      <Piece as="control" of="IconButton" page="icon-button">
        <IconButton
          label="Like"
          icon={iFavorite}
          pressedIcon={iFavoriteFilled}
          toggleable
          defaultPressed
          variant="filled"
          size="medium"
        />
      </Piece>
      <Piece as="control" of="Fab" page="fab">
        <Fab label="Create" icon={iAdd} extended variant="tertiaryContainer" />
      </Piece>
    </>
  );
}

function Choose() {
  const [volume, setVolume] = useState(60);
  return (
    <>
      <Piece as="mark" of="Switch" page="switch">
        <Switch defaultChecked aria-label="Notifications" />
      </Piece>
      <Piece as="control" of="Chips" page="chips">
        <div className="flex flex-wrap justify-center gap-2">
          <Chip label="Today" defaultSelected />
          <Chip label="This week" className="max-lg:hidden" />
        </div>
      </Piece>
      <Piece of="Slider" page="slider">
        <div className="w-[78%] lg:w-44">
          <Slider value={volume} onChange={setVolume} aria-label="Volume" />
        </div>
      </Piece>
      <Piece as="control" of="RadioGroup" page="radio-group">
        <RadioGroup
          aria-label="Size"
          defaultValue="M"
          className="flex flex-row gap-4"
        >
          {['S', 'M', 'L'].map((size) => (
            <label
              key={size}
              className="flex flex-col items-center gap-1 text-label-medium"
            >
              <Radio value={size} />
              {size}
            </label>
          ))}
        </RadioGroup>
      </Piece>
    </>
  );
}

function Write() {
  return (
    <>
      <Piece of="Search" page="search" wide>
        <div className="flex w-[88%] justify-center lg:w-96">
          <Search label="Search" placeholder="Search a place" />
        </div>
      </Piece>
      <Piece of="TextField" page="text-field">
        <div className="w-[88%] lg:w-48">
          <TextField
            label="City"
            name="city"
            variant="outlined"
            defaultValue="Lisbon"
          />
        </div>
      </Piece>
      <Piece of="Select" page="select">
        <div className="w-[88%] lg:w-44">
          <Select
            label="Country"
            defaultValue="pt"
            options={[
              { value: 'pt', label: 'Portugal' },
              { value: 'jp', label: 'Japan' },
              { value: 'br', label: 'Brazil' },
            ]}
          />
        </div>
      </Piece>
    </>
  );
}

function Move() {
  return (
    <>
      <Piece as="none" of="Tabs" page="tabs" wide>
        <div className="w-[84%]">
          <Tabs defaultSelectedTab={0} className="bg-transparent">
            {['Day', 'Week', 'Month'].map((label) => (
              <Tab
                key={label}
                label={label}
                className={{ tab: 'lg:h-20', label: 'lg:text-headline-small' }}
              />
            ))}
          </Tabs>
        </div>
      </Piece>
      <Piece as="control" of="Toolbar" page="toolbar" wide>
        <Toolbar variant="floating" accessibleLabel="Edit">
          <IconButton size="small" label="Undo" icon={iUndo} />
          <IconButton size="small" label="Redo" icon={iRedo} />
          <IconButton size="small" label="Copy" icon={iContentCopy} />
          <IconButton size="small" label="Share" icon={iShare} />
        </Toolbar>
      </Piece>
    </>
  );
}

function Tell() {
  return (
    <>
      <Piece of="ProgressIndicator" page="progress-indicator" wide>
        <div className="flex w-[82%] items-center gap-6 lg:w-96">
          <ProgressIndicator
            variant="circular-indeterminate"
            aria-label="Loading"
          />
          <ProgressIndicator
            variant="linear-determinate"
            value={64}
            aria-label="Upload"
            className="flex-1"
          />
        </div>
      </Piece>
      <Piece as="mark" of="Badge" page="badge">
        <Badge label={3} description="3 unread messages">
          <Icon icon={iNotifications} className="size-6" />
        </Badge>
      </Piece>
      <Piece as="control" of="Tooltip" page="tooltip">
        <Tooltip text="Anyone with the link can see it">
          <Button label="Share" variant="outlined" size="medium" />
        </Tooltip>
      </Piece>
    </>
  );
}

const PIECES: Record<Kind, () => ReactNode> = {
  act: Act,
  choose: Choose,
  write: Write,
  move: Move,
  tell: Tell,
};

/** The card and its dock share the place, with or without what is on them. */
const STAND =
  'absolute inset-y-[7cqh] end-[4cqw] flex w-[54cqw] flex-col gap-[2.5cqh] max-lg:inset-x-5 max-lg:bottom-[45cqh] max-lg:top-4 max-lg:w-auto max-lg:gap-3';
const DOCK =
  'flex justify-between rounded-full p-[1.2cqh] [--spot:13cqh] max-lg:p-1.5 max-lg:[--spot:14cqw]';
const SPOT = 'grid size-(--spot) shrink-0 place-items-center rounded-full';

/** The icons of the dock alone, at their places: what is seen of them on the disc (Lens.tsx). */
export function DockIcons() {
  return (
    <div className={STAND}>
      <div className="flex-1" />
      <div className={DOCK}>
        {KINDS.map(({ id, icon }) => (
          <span key={id} className={SPOT}>
            <Icon icon={icon} className="size-[42%]" />
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The components by what they are for. The disc is the chosen place of the dock, and the pieces of its family are on the card. The names
 * of all of them, which are links, are in the page from the start; the components of a family come when it is first shown, and stay.
 */
export function KindScene({
  near,
  kind,
  onKind,
}: {
  near: boolean;
  kind: Kind;
  onKind: (kind: Kind) => void;
}) {
  const met = useRef(new Set<Kind>());
  if (near) met.current.add(kind);

  const glide = (event: PointerEvent<HTMLElement>) => {
    if (!(event.buttons & 1)) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const at = Math.floor(((event.clientX - left) / width) * KINDS.length);
    const under = KINDS[Math.min(KINDS.length - 1, Math.max(0, at))].id;
    if (under !== kind) onKind(under);
  };

  return (
    <div className={STAND}>
      <div className="relative min-h-0 flex-1 rounded-[4rem] bg-(--card) text-on-surface max-lg:rounded-[2rem]">
        {KINDS.map(({ id }) => {
          const Pieces = PIECES[id];
          // The shown family does not animate `visibility`: it would show before its scene opens.
          return (
            <div
              key={id}
              inert={id !== kind}
              className={`absolute inset-0 grid grid-cols-2 p-[2.5cqw] ${still} ${id === kind ? 'transition-[opacity,scale] duration-400 delay-200 ease-out' : 'invisible scale-92 transition-[opacity,visibility,scale] opacity-0 duration-200'}`}
            >
              <Live value={met.current.has(id)}>
                <Pieces />
              </Live>
            </div>
          );
        })}
      </div>
      <div
        role="group"
        aria-label="Families of components"
        onPointerMove={glide}
        // A finger along the dock moves the disc. Up and down, it still scrolls the page.
        className={`${DOCK} touch-pan-y bg-(--card) text-on-surface`}
      >
        {KINDS.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            data-place={id === kind ? '' : undefined}
            aria-label={label}
            aria-pressed={id === kind}
            onClick={() => onKind(id)}
            className={`${SPOT} cursor-pointer outline-offset-2 outline-on-surface hover:bg-on-surface/8 focus-visible:outline-3`}
          >
            <Icon icon={icon} className="size-[42%]" />
          </button>
        ))}
      </div>
    </div>
  );
}

import { Fragment, type KeyboardEvent, type PointerEvent, useRef } from 'react';
import {
  Button,
  Chip,
  DatePicker,
  Icon,
  Motion,
  Radio,
  RadioGroup,
  Slider,
  Switch,
  TextField,
} from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { type EngineTheme, HUES, kebab, type PaletteName } from './engine';
import { still } from './look';

/** The switch of the first screen. Turning it on lights the page. */
export function SwitchScene({
  on,
  onToggle,
  discReady,
}: {
  on: boolean;
  onToggle: (on: boolean) => void;
  discReady: boolean;
}) {
  return (
    <div className="absolute bottom-[8cqh] end-[4cqw] h-[29.5cqw] w-[48cqw] max-lg:end-[7cqw] max-lg:h-[53cqw] max-lg:w-[86cqw]">
      <div className="flex w-13 origin-top-left [scale:tan(atan2(48cqw,52px))] max-lg:[scale:tan(atan2(86cqw,52px))]">
        <Switch
          checked={on}
          onCheckedChange={onToggle}
          aria-label="Light the page"
          className={{
            switch: 'border-1 border-(--edge) bg-(--track)',
            // Until the page runs, the switch draws its own handle.
            handle: discReady ? 'opacity-0' : '',
            stateLayer: 'hidden',
          }}
        />
        <span
          data-place
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full ${on ? 'end-1 size-6' : 'start-2 size-4'}`}
        />
      </div>
    </div>
  );
}

/** A month. The disc is the mark of the chosen day, so the day itself draws none. */
export function DateScene({
  day,
  onDay,
}: {
  day: Date;
  onDay: (day: Date) => void;
}) {
  return (
    <div className="absolute end-[4cqw] top-1/2 h-0 w-[min(50cqw,76cqh)] max-lg:start-[11cqw] max-lg:top-4 max-lg:w-[78cqw]">
      <div className="absolute start-0 w-80 origin-top-left [scale:tan(atan2(min(50cqw,76cqh),320px))] max-lg:[scale:tan(atan2(78cqw,320px))] lg:origin-left lg:-translate-y-1/2">
        <DatePicker
          value={day}
          onChange={(next) => next && onDay(next)}
          locale="en"
          className={{
            datePicker:
              'w-full bg-(--card) [&_[aria-selected=true]_button]:bg-transparent [&_[aria-selected=true]_button]:text-on-surface',
          }}
        />
      </div>
    </div>
  );
}

/** Every hue in a ring. The disc is the source color: the reader turns it, and the engine works out the rest. */
export function WheelScene({
  hue,
  onHue,
  theme,
}: {
  hue: number;
  onHue: (hue: number) => void;
  theme: EngineTheme;
}) {
  const ring = useRef<HTMLDivElement>(null);
  const turn = (event: PointerEvent) => {
    if (!(event.buttons & 1)) return;
    const box = ring.current?.getBoundingClientRect();
    if (!box) return;
    const angle = Math.atan2(
      event.clientX - box.left - box.width / 2,
      -(event.clientY - box.top - box.height / 2),
    );
    onHue(Math.round(((angle * 180) / Math.PI + 360) % 360));
  };
  const press = (event: KeyboardEvent) => {
    const by = {
      ArrowRight: 5,
      ArrowUp: 5,
      ArrowLeft: -5,
      ArrowDown: -5,
      PageUp: 30,
      PageDown: -30,
    }[event.key];
    if (!by) return;
    event.preventDefault();
    onHue((hue + by + 360) % 360);
  };
  const angle = (hue * Math.PI) / 180;

  return (
    <div className="absolute start-[4cqw] top-1/2 aspect-square w-[min(84cqh,52cqw)] -translate-y-1/2 max-lg:start-[8cqw] max-lg:top-4 max-lg:w-[min(84cqw,54cqh)] max-lg:translate-y-0">
      <div
        ref={ring}
        role="slider"
        tabIndex={0}
        aria-label="Hue of the source color"
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={Math.round(hue)}
        aria-valuetext={theme.source}
        onPointerDown={(event) => {
          ring.current?.setPointerCapture(event.pointerId);
          turn(event);
        }}
        onPointerMove={turn}
        onKeyDown={press}
        style={{ background: `conic-gradient(${HUES.join(',')})` }}
        className="absolute inset-0 cursor-grab touch-pan-y rounded-full outline-offset-4 outline-on-surface focus-visible:outline-3 active:cursor-grabbing"
      >
        {/* A finger on the disc turns it. Elsewhere on the ring, it still scrolls the page. */}
        <span
          data-place
          style={{
            left: `${50 + 40.5 * Math.sin(angle)}%`,
            top: `${50 - 40.5 * Math.cos(angle)}%`,
          }}
          className="absolute size-[15%] -translate-1/2 touch-none rounded-full"
        />
      </div>
      <div className="absolute inset-[19%] flex flex-col items-center justify-center gap-[6%] rounded-full bg-(--card) text-on-surface">
        <p className="font-[family-name:var(--font-unbounded)] text-[clamp(1.25rem,2.6cqw,3rem)] font-[750] tracking-[-.03em]">
          {theme.source}
        </p>
        <div className="flex items-center gap-3">
          <Button label="Button" size="small" />
          <Chip label="Chip" selected className="max-lg:hidden" />
          <Switch defaultChecked aria-label="Switch" />
        </div>
        <div className="w-[62%] max-lg:hidden">
          <Slider defaultValue={60} aria-label="Slider" />
        </div>
      </div>
    </div>
  );
}

/** The roles shown on each palette, by their name in the configuration. The first role of the first palette is the disc. */
const MARKS: Record<PaletteName, readonly string[]> = {
  primary: ['primary', 'primaryContainer'],
  secondary: ['secondary', 'secondaryContainer'],
  tertiary: ['tertiary', 'tertiaryContainer'],
  neutral: ['surface', 'outline', 'onSurface'],
};

/** The tones side by side, each as wide as the others, in one background. */
const bands = (tones: readonly string[]) =>
  `linear-gradient(to right,${tones
    .map(
      (tone, index) =>
        `${tone} ${(index / tones.length) * 100}% ${((index + 1) / tones.length) * 100}%`,
    )
    .join(',')})`;

/** Four palettes from the lightest tone to the darkest, and the place that the engine gives to each role on them. */
export function TonesScene({ theme }: { theme: EngineTheme }) {
  return (
    <div className="absolute inset-y-[7cqh] end-[4cqw] flex w-[54cqw] flex-col justify-between max-lg:inset-x-6 max-lg:bottom-[46cqh] max-lg:top-4 max-lg:w-auto">
      {(Object.keys(MARKS) as PaletteName[]).map((palette) => (
        <div key={palette} className="[--bar:13cqh] max-lg:[--bar:7.4cqh]">
          <div
            style={{ background: bands(theme.palettes[palette].tones) }}
            className="relative h-(--bar) rounded-full"
          />
          <div className="relative mx-[calc(var(--bar)/2)] h-0">
            {MARKS[palette].map((role, index, roles) => {
              // Two names that are close take two lines.
              const close =
                index > 0 &&
                Math.abs(theme.tones[role] - theme.tones[roles[index - 1]]) <
                  20;
              const isDisc = role === 'primary';
              const left = `${100 - theme.tones[role]}%`;
              const follow = `absolute -translate-x-1/2 transition-[left] duration-600 ${still}`;
              return (
                <Fragment key={role}>
                  {/* The disc flies to its own place: it needs it at once. */}
                  <span
                    data-place={isDisc ? '' : undefined}
                    style={{ left, background: `var(--color-${kebab(role)})` }}
                    className={`${isDisc ? 'absolute -translate-x-1/2 opacity-0' : follow} bottom-[calc(var(--bar)*.14)] size-[calc(var(--bar)*.72)] rounded-full outline-4 max-lg:outline-3 ${role === 'surface' ? 'outline-outline' : 'outline-(--rim)'}`}
                  />
                  <span
                    style={{ left }}
                    className={`${follow} ${close ? 'top-5.5 max-lg:top-4' : 'top-1.5 max-lg:top-1'} whitespace-nowrap font-mono text-label-medium max-lg:text-[.625rem] lg:text-label-large`}
                  >
                    {kebab(role)}
                  </span>
                </Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export const LANES = ['fast', 'default', 'slow'] as const;

/** The same trip on three springs. The disc runs in the middle one. */
export function SpringScene({
  away,
  onRun,
}: {
  away: boolean;
  onRun: () => void;
}) {
  return (
    <button
      type="button"
      aria-label="Run the three springs"
      onClick={onRun}
      className="absolute end-[4cqw] top-1/2 flex w-[56cqw] -translate-y-1/2 cursor-pointer flex-col gap-[3cqh] rounded-[8cqh] outline-offset-8 outline-on-surface [--lane:22cqh] focus-visible:outline-3 max-lg:inset-x-5 max-lg:top-4 max-lg:w-auto max-lg:translate-y-0 max-lg:gap-3 max-lg:[--lane:15cqh]"
    >
      {LANES.map((lane) => (
        <span
          key={lane}
          data-motion-scope
          className="relative block h-(--lane) rounded-full bg-(--card) text-on-surface"
        >
          <span
            className={`absolute inset-y-0 grid place-items-center font-mono text-title-medium transition-[left,right] duration-300 ${still} max-lg:text-label-medium ${away ? 'start-[calc(var(--lane)*.4)]' : 'end-[calc(var(--lane)*.4)]'}`}
          >
            spring.{lane}.spatial
          </span>
          {lane === 'default' ? (
            <span
              data-place
              className={`absolute top-[8%] aspect-square h-[84%] rounded-full ${away ? 'end-[calc(var(--lane)*.08)]' : 'start-[calc(var(--lane)*.08)]'}`}
            />
          ) : (
            <Motion
              as="span"
              layout={{ timing: `spring.${lane}.spatial` }}
              className={`absolute top-[8%] aspect-square h-[84%] rounded-full bg-tertiary ${away ? 'end-[calc(var(--lane)*.08)]' : 'start-[calc(var(--lane)*.08)]'}`}
            />
          )}
        </span>
      ))}
    </button>
  );
}

/** A button that becomes the form it opens. The disc is both. */
export function OpenScene({
  open,
  onOpen,
  day,
}: {
  open: boolean;
  onOpen: (open: boolean) => void;
  day: Date;
}) {
  return open ? (
    <form
      data-place
      onSubmit={(event) => {
        event.preventDefault();
        onOpen(false);
      }}
      className="absolute start-[4cqw] top-1/2 flex min-h-[62cqh] w-[50cqw] -translate-y-1/2 flex-col justify-between gap-6 rounded-[4rem] p-14 text-on-surface max-lg:inset-x-5 max-lg:top-4 max-lg:min-h-0 max-lg:w-auto max-lg:translate-y-0 max-lg:gap-4 max-lg:rounded-[2rem] max-lg:p-6"
    >
      <p className="font-[family-name:var(--font-unbounded)] text-[clamp(1.4rem,3.4cqw,4rem)] font-[750] tracking-[-.03em]">
        New event
      </p>
      <TextField
        label="Title"
        name="title"
        defaultValue="Lunch with the team"
      />
      <div className="flex items-center justify-between text-title-large lg:text-headline-small">
        {day.toLocaleDateString('en', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        })}
        <Switch defaultChecked aria-label="Remind me" />
      </div>
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="text"
          size="medium"
          label="Cancel"
          onClick={() => onOpen(false)}
        />
        <Button type="submit" size="medium" label="Save" />
      </div>
    </form>
  ) : (
    <button
      type="button"
      data-place
      aria-label="New event"
      onClick={() => onOpen(true)}
      className="absolute start-[calc(29cqw-14cqh)] top-[calc(50%-14cqh)] grid size-[28cqh] cursor-pointer place-items-center rounded-full text-on-primary outline-offset-6 outline-on-surface focus-visible:outline-3 max-lg:start-[calc(50%-12cqh)] max-lg:top-[14cqh] max-lg:size-[24cqh]"
    >
      <Icon icon={iAdd} className="size-1/2" />
    </button>
  );
}

export const FRAMEWORKS = ['react', 'angular', 'svelte'] as const;
export type Framework = (typeof FRAMEWORKS)[number];
export const FRAMEWORK_NAMES: Record<Framework, string> = {
  react: 'React',
  angular: 'Angular',
  svelte: 'Svelte',
};

/** The choice of a framework. The disc is the dot of the chosen radio. */
export function FrameworkScene({
  framework,
  onFramework,
}: {
  framework: Framework;
  onFramework: (framework: Framework) => void;
}) {
  return (
    <RadioGroup
      aria-label="Framework"
      value={framework}
      onValueChange={(value: string) => onFramework(value as Framework)}
      className="absolute start-[4cqw] top-1/2 flex -translate-y-1/2 flex-col gap-[5cqh] [--dot:7cqw] max-lg:start-6 max-lg:top-6 max-lg:translate-y-0 max-lg:gap-[4.4cqh] max-lg:[--dot:15cqw]"
    >
      {FRAMEWORKS.map((name) => (
        <label
          key={name}
          className="flex cursor-pointer items-center gap-[2.4cqw] font-[family-name:var(--font-unbounded)] text-[6.6cqw] font-[750] leading-none tracking-[-.045em] max-lg:gap-4 max-lg:text-[12.6cqw]"
        >
          <span className="relative size-(--dot) shrink-0">
            <span className="absolute start-0 top-0 flex origin-top-left [scale:tan(atan2(var(--dot),20px))]">
              <Radio
                value={name}
                className={{
                  dot: 'opacity-0',
                  outline: 'border-current!',
                  stateLayer: 'hidden',
                }}
              />
            </span>
            {name === framework && (
              <span
                data-place
                className="pointer-events-none absolute inset-1/4 rounded-full"
              />
            )}
          </span>
          {FRAMEWORK_NAMES[name]}
        </label>
      ))}
    </RadioGroup>
  );
}

/** The last thing that the disc becomes. */
export function StartScene() {
  return (
    <a
      data-place
      href="/get-started/introduction"
      className="absolute inset-x-[4cqw] bottom-[8cqh] grid h-[40cqh] place-items-center rounded-full font-[family-name:var(--font-unbounded)] text-[8.6cqw] font-[750] leading-none tracking-[-.045em] text-(--ground) outline-offset-8 outline-(--ink) focus-visible:outline-3 max-lg:inset-x-5 max-lg:bottom-[12cqh] max-lg:h-[26cqh] max-lg:text-[10cqw]"
    >
      Get started
    </a>
  );
}

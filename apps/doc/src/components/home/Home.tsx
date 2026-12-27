import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@udixio/ui-react';
import { iArrowForward } from '@udixio/icons-rounded-400/arrow_forward';
import { PaletteControls, ToneControls } from './controls';
import { Disc } from './Disc';
import type { EngineSettings } from './engine';
import { usePaint } from './usePaint';
import { themeConfigStore } from '@/stores/themeConfigStore';
import { useStore } from '@nanostores/react';
import { useStep } from './useStep';
import { useTheme } from './useTheme';
import { Code, FrameworkCode, ThemeFile } from './Code';
import { Extras } from './Extras';
import { display, lead, still, title } from './look';
import { Lens } from './Lens';
import { type Kind, KINDS, KindScene } from './KindScene';
import { Scene } from './Scene';
import {
  DateScene,
  type Framework,
  FrameworkScene,
  OpenScene,
  SpringScene,
  StartScene,
  SwitchScene,
  TonesScene,
  WheelScene,
} from './scenes';
import { paintOfStep, type Worlds } from './paint';
import { BEHIND, PLACES, STEP } from './steps';
import { useBeats } from './useBeats';
import { useDisc } from './useDisc';

/** The words of one step. On a wide screen they wait for their step: the scene before it can still be on their side. */
function Words({
  on,
  side = 'start',
  children,
}: {
  on: boolean;
  side?: 'start' | 'end';
  children: ReactNode;
}) {
  return (
    <section
      data-step
      className="flex min-h-[calc(100svh-4rem)] flex-col px-6 pb-[8svh] max-lg:pt-[60svh] lg:min-h-svh lg:justify-center lg:px-[4vw] lg:py-[10svh]"
    >
      <div
        className={`transition-opacity ${still} lg:w-[33vw] ${on ? 'delay-200 duration-300' : 'duration-200 lg:opacity-0'} ${side === 'end' ? 'lg:ms-auto' : ''}`}
      >
        {children}
      </div>
    </section>
  );
}

type HomeProps = {
  /** The themes of the first scenes, and the first theme of the reader, worked out with the page. */
  worlds: Record<'light' | 'dark', Worlds>;
  reader: EngineSettings;
  /** How many components there are. */
  count: number;
};

/** One disc goes down the page, from one giant component to the next. In each one it has another use. */
export function Home({ worlds, reader, count }: HomeProps) {
  const story = useRef<HTMLDivElement>(null);
  const step = useStep(story, 0.72);
  // The furthest step whose words have come on the screen: its scene is made ready before the step is reached, and then stays.
  const coming = useStep(story, 0.98);
  const [furthest, setFurthest] = useState(0);
  if (coming > furthest) setFurthest(coming);
  const near = (index: number) => index <= furthest;
  const [on, setOn] = useState(false);
  const [day, setDay] = useState(() => new Date(2027, 4, 14));
  const [settings, setSettings] = useState(reader);
  const [touched, setTouched] = useState(false);
  // Until a family is chosen, by the page or by the reader, the first one is there.
  const [chosen, setKind] = useState<Kind>();
  const kind = chosen ?? KINDS[0].id;
  const [away, setAway] = useState(false);
  const [open, setOpen] = useState(false);
  const [framework, setFramework] = useState<Framework>('react');
  // The page follows the mode of the site, until the reader sets one for the theme that they make.
  const dark = useStore(themeConfigStore, { ssr: 'initial' }).isDark ?? true;
  const world = worlds[dark ? 'dark' : 'light'];
  const engine = useMemo(
    () => ({ ...settings, dark: settings.dark ?? dark }),
    [settings, dark],
  );
  const theme = useTheme(engine, world.reader);

  const { stage, places, place, trip } = useDisc(
    PLACES,
    step,
    [step, on, day.getTime(), kind, away, open, framework].join(),
    [settings.hue, theme, furthest],
  );

  const paint = useMemo(
    () => paintOfStep(step, { world, theme, on, open }),
    [step, world, theme, on, open],
  );
  const landed = useRef(step);
  const duration =
    landed.current !== step
      ? 1000
      : step === STEP.switch
        ? 1300
        : step === STEP.wheel
          ? 60
          : 500;
  useEffect(() => {
    const landing = setTimeout(() => (landed.current = step), 1000);
    return () => clearTimeout(landing);
  }, [step]);
  usePaint(story, paint, duration);

  const set = (change: Partial<EngineSettings>) => {
    setTouched(true);
    setSettings((current) => ({ ...current, ...change }));
  };

  useBeats(step, {
    hue: settings.hue,
    touched,
    setOn,
    setKind,
    setAway,
    setOpen,
    setSettings,
  });

  return (
    <div
      ref={story}
      data-home
      className="relative grid grid-cols-[minmax(0,1fr)] bg-(--ground) text-(--ink) [&>*]:col-start-1 [&>*]:row-start-1"
    >
      <div className="max-lg:pointer-events-none max-lg:z-20">
        <div
          ref={stage}
          className="sticky top-16 h-[calc(100svh-4rem)] overflow-clip [container-type:size] lg:top-0 lg:h-svh"
        >
          {/* On a phone, the words go under the scene. */}
          <div
            className={`absolute inset-x-0 top-0 h-[56cqh] bg-(--ground) transition-opacity duration-500 ${still} lg:hidden ${step === STEP.switch || step === STEP.start ? 'opacity-0 delay-300' : ''}`}
          />
          <Scene
            index={STEP.switch}
            step={step}
            near={near(STEP.switch)}
            place={places[STEP.switch]}
          >
            <SwitchScene on={on} onToggle={setOn} discReady={!!places[0]} />
          </Scene>
          <Scene
            index={STEP.date}
            step={step}
            near={near(STEP.date)}
            place={places[STEP.date]}
          >
            <DateScene day={day} onDay={setDay} />
          </Scene>
          <Scene index={STEP.kind} step={step} near place={places[STEP.kind]}>
            <KindScene near={near(STEP.kind)} kind={kind} onKind={setKind} />
          </Scene>
          <Scene
            index={STEP.wheel}
            step={step}
            near={near(STEP.wheel)}
            place={places[STEP.wheel]}
          >
            <WheelScene
              hue={settings.hue}
              onHue={(hue) => set({ hue })}
              theme={theme}
            />
          </Scene>
          <Scene
            index={STEP.tones}
            step={step}
            near={near(STEP.tones)}
            place={places[STEP.tones]}
          >
            <TonesScene theme={theme} />
          </Scene>
          <Scene
            index={STEP.springs}
            step={step}
            near={near(STEP.springs)}
            place={places[STEP.springs]}
          >
            <SpringScene away={away} onRun={() => setAway((value) => !value)} />
          </Scene>
          <Scene
            index={STEP.open}
            step={step}
            near={near(STEP.open)}
            place={places[STEP.open]}
            className="z-10"
          >
            <OpenScene open={open} onOpen={setOpen} day={day} />
          </Scene>
          <Scene
            index={STEP.framework}
            step={step}
            near={near(STEP.framework)}
            place={places[STEP.framework]}
          >
            <FrameworkScene framework={framework} onFramework={setFramework} />
          </Scene>
          <Scene
            index={STEP.start}
            step={step}
            near={near(STEP.start)}
            place={places[STEP.start]}
            className="z-10"
          >
            <StartScene />
          </Scene>
          {/* Its own scope: the scenes change all the time, and only the disc has to follow. */}
          <div
            data-motion-scope
            className={`pointer-events-none absolute inset-0 ${BEHIND.includes(step) ? '' : 'z-10'}`}
          >
            {place && <Disc step={step} place={place} trip={trip} />}
          </div>
          {place && (
            <Lens
              step={step}
              dockNear={near(STEP.kind)}
              place={place}
              trip={trip}
              day={day}
              dayPlace={places[STEP.date]}
            />
          )}
        </div>
      </div>
      <div className="pointer-events-none relative lg:z-10 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_[data-live]]:pointer-events-auto">
        <section
          data-step
          className="h-[calc(100svh-4rem)] px-6 pt-[5svh] lg:h-svh lg:px-[4vw] lg:pt-[7svh]"
        >
          <h1 className={`${display} text-[clamp(2.3rem,7vw,9rem)]`}>
            Interfaces worth
            <br className="max-lg:hidden" /> a closer look
          </h1>
          <p className={`${lead} max-w-[34ch]!`}>
            Udixio UI is a component library with its own theme engine and its
            own motion, for React, Angular and Svelte.
          </p>
          <div className="mt-7">
            <Button
              size="medium"
              label="Get started"
              href="/get-started/introduction"
              icon={iArrowForward}
              iconPosition="end"
              className="bg-(--ink) text-(--ground)"
            />
          </div>
        </section>
        <Words on={step === STEP.date}>
          <h2 className={title}>All {count} work the way people expect</h2>
          <p className={lead}>
            Pick another date with the mouse, a finger or the arrow keys. Every
            component handles all three, and talks to screen readers.
          </p>
        </Words>
        <Words on={step === STEP.kind}>
          <h2 className={title}>One for every job</h2>
          <p className={lead}>
            Components{' '}
            {KINDS.map(({ id, words }, index) => (
              <span key={id}>
                {index > 0 && (index === KINDS.length - 1 ? ' and ' : ', ')}
                <span
                  className={`underline decoration-2 underline-offset-4 transition-[text-decoration-color] duration-300 ${still} ${id === kind ? 'decoration-current' : 'decoration-transparent'}`}
                >
                  {words}
                </span>
              </span>
            ))}
            . Move the disc along the dock and try them.
          </p>
          <div className="mt-7">
            <Button
              size="medium"
              label={`See the ${count} components`}
              href="/components"
              icon={iArrowForward}
              iconPosition="end"
              className="bg-(--ink) text-(--ground)"
            />
          </div>
        </Words>
        <Words on={step === STEP.wheel} side="end">
          <h2 className={title}>Start from one color</h2>
          <p className={lead}>
            Turn the disc. The theme engine reads the hue, the depth and the
            light of your color, and works out the{' '}
            {Object.keys(theme.tones).length} colors an interface needs. The
            rest of this page now wears them.
          </p>
        </Words>
        <Words on={step === STEP.tones}>
          <h2 className={title}>Every role finds its tone</h2>
          <p className={lead}>
            A button, its text and the surface under them each take a tone from
            a palette. Raise the contrast or go dark: they move until everything
            reads well.
          </p>
          <ToneControls
            contrast={settings.contrast}
            dark={engine.dark}
            onChange={set}
          />
        </Words>
        <section className="px-6 pb-[14svh] lg:px-[4vw] lg:pb-[24svh]">
          <div className="lg:w-[33vw]">
            <h3 className={`${display} text-[clamp(1.5rem,2.4vw,3.25rem)]`}>
              All of it is yours to change
            </h3>
            <p className={lead}>
              Give a palette its own hue, add one for your brand, or write a
              role yourself. The whole theme stays in one file.
            </p>
            <PaletteControls own={settings.own} theme={theme} onChange={set} />
            <ThemeFile settings={settings} source={theme.source} />
          </div>
        </section>
        <Words on={step === STEP.springs}>
          <h2 className={title}>Motion that has weight</h2>
          <p className={lead}>
            One trip, three springs.{' '}
            <code className="font-mono text-[.9em]">@udixio/motion</code> moves
            every component, and your own elements too. It runs on the animation
            engine of the browser, and keeps still for people who ask for less
            motion.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              size="medium"
              label={away ? 'Send them back' : 'Run them again'}
              onClick={() => setAway((value) => !value)}
              className="bg-(--ink) text-(--ground)"
            />
            <Button
              size="medium"
              variant="text"
              label="How motion works"
              href="/motion"
              className="text-(--ink)"
            />
          </div>
        </Words>
        <Words on={step === STEP.open} side="end">
          <h2 className={title}>One thing becomes the next</h2>
          <p className={lead}>
            The button grows into the form that it opens, and the form goes back
            into the button. Give both the same name and the package does the
            travel.
          </p>
          <Code>{`<Motion layout shared="event">\n  …\n</Motion>`}</Code>
        </Words>
        <Words on={step === STEP.framework} side="end">
          <h2 className={title}>Written for your framework</h2>
          <p className={lead}>
            The same components, the same props and the same behavior, written
            the way each framework writes them.
          </p>
          <FrameworkCode framework={framework} />
        </Words>
        <div data-live className="relative z-30 max-lg:mt-[10svh]">
          <Extras />
        </div>
        <section
          data-step
          className="h-svh px-6 pt-[14svh] text-center lg:px-[4vw] lg:pt-[12svh]"
        >
          <h2
            className={`${display} text-[clamp(2.3rem,6vw,8rem)] transition-opacity ${still} ${step === STEP.start ? 'delay-200 duration-300' : 'opacity-0 duration-200'}`}
          >
            Now make it yours
          </h2>
        </section>
      </div>
    </div>
  );
}

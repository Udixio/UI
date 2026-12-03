import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefCallback,
} from 'react';
import {
  attach,
  type Attached,
  isMotionDevelopment,
  listedTarget,
  motionsWhenDefined,
  playListed,
  setPresentByHidden,
  type Attachment,
  type Binding,
  type BindOptions,
  type DeferredMotion,
  type Live,
  type ManualPlayOptions,
  type MotionBinding,
  type MotionElement,
  type MotionEndEvent,
  type MotionHandle,
  type MotionKind,
  type MotionSource,
  type MotionStartEvent,
  type PresenceOptions,
  type PresenceTaker,
  type Target,
  type Triggers,
} from '@udixio/motion';

/** The options of `useMotion`, and the props `Motion` passes to it. */
export interface UseMotionOptions {
  /** Whether the element is present. Default: true. */
  present?: boolean;
  /**
   * Each change of this value calls `play()` without a kind: the first listed motion that is not a presence plays. An
   * emphasis replays, a reveal replays from its first frame, a layout compares and moves (so `state={wide}` with an inline
   * width moves the element once the new width is applied), a loop resumes.
   */
  state?: unknown;
  /** Treat the element as already in place: no entry. Default: true when hydrating server content. */
  settled?: boolean;
  /**
   * The shared identity of the element: a layout motion morphs from the place of another element that held the same key.
   * A change of it binds the element again.
   */
  shared?: string;
  /**
   * Pauses a loop while true and plays it again when false: a loop pauses by itself out of view, and this holds it for the
   * author too (WCAG 2.2.2), so a `pause: 'control'` loop needs a visible control that sets it. Ignored without a loop.
   */
  paused?: boolean;
  /**
   * Where focus goes when an exit starts with focus inside the element (WCAG 2.4.3): an element, or a function that gives one
   * when the exit starts. Read when the element is attached, so pass a function to name an element that renders later.
   */
  restoreFocus?: BindOptions['restoreFocus'];
}

/** The options of `useMotion`'s object form: the triggers of `attach`, and the options every form takes. */
export interface UseMotionTriggers extends Triggers, Target, UseMotionOptions {
  /** The legacy motions of the element: a defined name, a definition, or a list of them, as `useMotion`'s first argument. */
  name?: MotionSource | readonly MotionSource[];
  /** Called when a transition of the element begins, with the `motion-start` event dispatched on it. */
  onMotionStart?: (event: MotionStartEvent) => void;
  /** Called when a transition of the element ends, with the `motion-end` event dispatched on it. */
  onMotionEnd?: (event: MotionEndEvent) => void;
}

/**
 * The controls of the motions of an element: what `useMotion` returns besides its ref, and what `Motion` gives to its
 * `motionRef`.
 */
export interface MotionControls {
  /**
   * Plays a motion of the element and returns its handle. Without an argument, or with a kind (`presence`, `emphasis`,
   * `layout`, `view`, `loop`), the legacy binding of that kind: without an argument, the first listed motion that is not a
   * presence. An emphasis replays, a reveal replays from its first frame, a layout compares and moves now, a loop resumes.
   * A scrub follows the scroll and a presence is shown or hidden with `present`: their `play()` plays nothing and returns
   * undefined, reported in development. With a motion (a name, a definition or a spec), it is the manual play of the
   * element's attachment: an element with no trigger is attached by this first call, with no entry, so the handle is returned
   * (undefined only while the element is not rendered). With `{ trigger }`, it replays the motion of a trigger that replays,
   * such as `change`, and returns the handle of that replay.
   */
  play: (
    what?: MotionKind | MotionSource | TriggerReplayOf,
    options?: ManualPlayOptions,
  ) => MotionHandle | undefined;
  /**
   * The core binding of a kind (handle: pause, reverse, seek), once bound. Without a kind, the one `play()` without a kind
   * plays: the first listed motion that is not a presence, else the presence.
   */
  getBinding: (kind?: MotionKind) => MotionBinding | undefined;
  /** The binding of a trigger of the element (`presence`, `hover`, `press`, `scroll` or a defined one), once its trigger is bound, which may be after its entry has loaded; undefined until then. */
  binding: (trigger: string) => Binding | undefined;
}

/** What `useMotion` returns: the ref of the animated element, whether to render it, and the controls of its motions. */
export interface UseMotionReturn<
  T extends MotionElement,
> extends MotionControls {
  /** Put it on the animated element. */
  ref: RefCallback<T>;
  /**
   * True while the element must be rendered: present, or still leaving. A conditional render (`mounted &&` ...) removes the
   * element once its exit has played; an element that stays in the DOM is rendered always, with `hidden={!present}`.
   */
  mounted: boolean;
}

/** A replay of a trigger by its name, as `play({ trigger })` takes it: the attachment's `TriggerReplay`, written here by its shape. */
interface TriggerReplayOf {
  readonly trigger: string;
}

/** Whether a value of `play()` is a replay of a trigger, rather than a motion or a kind. */
const isTriggerReplay = (
  what: MotionKind | MotionSource | TriggerReplayOf,
): what is TriggerReplayOf =>
  typeof what === 'object' && what !== null && 'trigger' in what;

/** The kind words of `play()`: a play of the legacy binding of that kind. */
const KIND_WORDS: readonly MotionKind[] = [
  'presence',
  'emphasis',
  'layout',
  'view',
  'loop',
];

const subscribe = () => () => {};

const sourceKey = (source: MotionSource): string =>
  typeof source === 'string'
    ? source
    : 'name' in source
      ? source.name
      : JSON.stringify(source);

/**
 * The key of the legacy motions of an element: their sources in order, and the shared identity. A change of it binds them again.
 * @param sources - The motions of the element.
 * @param shared - The shared identity of the element.
 * @returns The key.
 */
const legacyKeyOf = (
  sources: readonly MotionSource[],
  shared: string | undefined,
): string => JSON.stringify([sources.map(sourceKey), shared ?? null]);

const isList = (
  source: MotionSource | readonly MotionSource[],
): source is readonly MotionSource[] => Array.isArray(source);

/** The motions of a source or a list: a string is split on whitespace, and so is each string of a list. */
const motionsOf = (
  source: MotionSource | readonly MotionSource[],
): MotionSource[] => {
  const list: readonly MotionSource[] = isList(source) ? source : [source];
  return list.flatMap((each): MotionSource[] =>
    typeof each === 'string' ? each.split(/\s+/).filter(Boolean) : [each],
  );
};

/** The binding of a kind among the deferred motions of an element; without a kind, the one play() without a kind plays. */
const bindingOf = (
  motions: readonly DeferredMotion[],
  kind?: MotionKind,
): MotionBinding | undefined =>
  listedTarget(
    motions.map((each) => each.binding),
    kind,
  );

/** Whether a value of `play()` is a kind word, rather than a motion. */
const isKind = (
  what: MotionKind | MotionSource | TriggerReplayOf,
): what is MotionKind =>
  typeof what === 'string' && (KIND_WORDS as readonly string[]).includes(what);

/** The options form of a presence: an object with its own keys, not a motion (a spec, or a definition, has none of them). */
type PresenceObject = Exclude<NonNullable<Triggers['presence']>, MotionSource>;

const isPresenceObject = (
  presence: NonNullable<Triggers['presence']>,
): presence is PresenceObject =>
  typeof presence === 'object' &&
  !(
    'keyframes' in presence ||
    'verb' in presence ||
    'spec' in presence ||
    'name' in presence
  );

/**
 * The value of `state` as the app states read it: a name, a list of names, or null. Any other value is the legacy `state` of a
 * motion that replays, which the app states do not read, so it names none.
 * @param state - The value of `state`.
 * @returns The app states it names.
 */
const appStatesOf = (state: unknown): Live['state'] =>
  typeof state === 'string' || state === null || Array.isArray(state)
    ? state
    : undefined;

/** The triggers of an element, as the object form of `useMotion` gives them. */
type TriggerOptions = Pick<
  UseMotionTriggers,
  | 'presence'
  | 'hover'
  | 'press'
  | 'scroll'
  | 'triggers'
  | 'restoreFocus'
  | 'change'
  | 'inView'
  | 'focus'
  | 'pointer'
  | 'loop'
  | 'layout'
  | 'states'
  | 'stagger'
  | 'split'
  | 'shared'
  | 'state'
>;

/** Whether the element has a trigger, and so an attachment. The target (`stagger`, `split`, `shared`) is no trigger: it alone attaches nothing. */
const hasTriggers = (options: TriggerOptions): boolean =>
  options.presence !== undefined ||
  options.hover !== undefined ||
  options.press !== undefined ||
  options.scroll !== undefined ||
  options.triggers !== undefined ||
  options.change !== undefined ||
  options.inView !== undefined ||
  options.focus !== undefined ||
  options.pointer !== undefined ||
  options.loop !== undefined ||
  options.layout !== undefined ||
  options.states !== undefined;

/**
 * The triggers as `attach` reads them. The presence is given in its options form, which carries the `restoreFocus` of the
 * element and, when it is set, `enterOnAttach`: the same object at each render, so that an update compares it as unchanged.
 * @param options - The triggers of the element.
 * @param enterOnAttach - Whether the element enters when it is attached: false for content painted before it was attached.
 * @returns The triggers, without `present`, which `update` keeps.
 */
function triggersOf(
  options: TriggerOptions,
  enterOnAttach: boolean | undefined,
): Attached {
  const { presence, restoreFocus } = options;
  return {
    presence:
      presence === undefined
        ? undefined
        : presenceOf(presence, restoreFocus, enterOnAttach),
    hover: options.hover,
    press: options.press,
    scroll: options.scroll,
    triggers: options.triggers,
    change: options.change,
    inView: options.inView,
    focus: options.focus,
    pointer: options.pointer,
    loop: options.loop,
    layout: options.layout,
    states: options.states,
    state: appStatesOf(options.state),
    stagger: options.stagger,
    split: options.split,
    shared: options.shared,
  };
}

/** The presence in its options form, with the element's `restoreFocus` and `enterOnAttach` where the presence sets none. */
function presenceOf(
  presence: NonNullable<Triggers['presence']>,
  restoreFocus: PresenceOptions['restoreFocus'],
  enterOnAttach: boolean | undefined,
): PresenceObject {
  const given: Partial<PresenceObject> = isPresenceObject(presence)
    ? presence
    : { enter: presence };
  return {
    enter: given.enter,
    exit: given.exit,
    restoreFocus: given.restoreFocus ?? restoreFocus,
    enterOnAttach: given.enterOnAttach ?? enterOnAttach,
  };
}

/**
 * Listens to the transitions of an element, through the `motion-start` and `motion-end` events the core dispatches on it. The
 * listeners read the latest props, so a new function at each render is called without another listener.
 * @param element - The element the core dispatches on.
 * @param latest - The props of the latest render, read when an event arrives.
 * @returns What removes the listeners.
 */
function listenTo(
  element: Element,
  latest: () => Pick<UseMotionTriggers, 'onMotionStart' | 'onMotionEnd'>,
): () => void {
  const start = (event: Event) =>
    latest().onMotionStart?.(event as MotionStartEvent);
  const end = (event: Event) => latest().onMotionEnd?.(event as MotionEndEvent);
  element.addEventListener('motion-start', start);
  element.addEventListener('motion-end', end);
  return () => {
    element.removeEventListener('motion-start', start);
    element.removeEventListener('motion-end', end);
  };
}

/**
 * Connects a React element to one or more named motions of `@udixio/motion`, and to its triggers.
 *
 * The hook holds no animation logic: it binds the element through the core
 * (`motionsWhenDefined` for the named motions, `attach` for the triggers), tells both when `present` changes, keeps the
 * element rendered until its exits have finished, and calls `play()` when `state` changes. Several sources, a list or names
 * separated by spaces, bind each of them to the element, one per kind, so one element can hold a presence and a layout.
 * Render the element while `mounted` is true and put `ref` on it.
 *
 * Its object form takes the triggers instead of the first argument: `useMotion({ presence, hover, press, scroll, triggers,
 * present })`. A change of a trigger prop updates the element, which is not attached again; a change of `name` or `shared`
 * binds the legacy motions again and leaves the attachment as it is.
 *
 * @example
 * ```tsx
 * function Sheet({ open }: { open: boolean }) {
 *   const panel = useMotion('slide', { present: open });
 *   return panel.mounted && <div ref={panel.ref}>…</div>;
 * }
 * ```
 *
 * @example
 * ```tsx
 * // A submenu that stays in the DOM, hidden while closed: its links are in the server HTML.
 * function Submenu({ open }: { open: boolean }) {
 *   const menu = useMotion('fade', { present: open });
 *   return <ul ref={menu.ref} hidden={!open}>…</ul>;
 * }
 * ```
 *
 * @example
 * ```tsx
 * // A card that enters with a presence, and lifts on hover.
 * const card = useMotion({ presence: 'rise', hover: 'lift', present });
 * ```
 *
 * @example
 * ```tsx
 * // A list item that enters and leaves, and moves when its neighbours change.
 * const item = useMotion(['fade', 'reflow'], { present });
 * ```
 *
 * @example
 * ```tsx
 * // A thumbnail and its detail share a key: the detail morphs out of the thumbnail.
 * const detail = useMotion('reflow', { shared: `pic-${id}` });
 * ```
 *
 * @example
 * ```tsx
 * // A spinner that turns while loading and holds still otherwise: a loop pauses by itself out of view.
 * const spinner = useMotion('rotate', { paused: !loading });
 * ```
 *
 * @devx
 * - `mounted` stays true while an exit plays, so the element is removed only
 *   once the exit has finished. Do not unmount it yourself on `present`.
 * - An element rendered with `hidden={!present}` stays in the DOM, as in HTML:
 *   when `present` turns false it stays displayed while its exit plays, then
 *   `hidden` hides it and its neighbours make room; when it turns true, the
 *   entry plays. Use it for navigation and content, whose links and text must
 *   be in the server HTML; render transient UI with `mounted`.
 * - Each change of `state` calls `play()` without a kind: the first listed
 *   motion that is not a presence plays, a layout included. Only `appear`
 *   and `disappear` have a presence: when `present` turns false, any other
 *   motion is removed at once, without an exit.
 * - Hydrated server content is treated as already in place, so the first
 *   attach plays no entry; a later remount plays it.
 * - An element carries one motion of each kind: of two sources of one kind,
 *   such as `['fade', 'slide']`, the first listed is bound and the other is
 *   ignored, reported in development. Define one motion whose keyframes do both.
 * @limitations
 * - The element must accept a `ref` that is a DOM element. A component that
 *   does not forward its ref cannot be animated.
 * - The motion is bound to the element itself, not to its children.
 */
export function useMotion<T extends MotionElement = HTMLElement>(
  source: MotionSource | readonly MotionSource[],
  options?: UseMotionOptions,
): UseMotionReturn<T>;
export function useMotion<T extends MotionElement = HTMLElement>(
  options: UseMotionTriggers,
): UseMotionReturn<T>;
export function useMotion<T extends MotionElement = HTMLElement>(
  source: MotionSource | readonly MotionSource[] | UseMotionTriggers,
  options: UseMotionOptions = {},
): UseMotionReturn<T> {
  return useMotionTriggers<T>(
    isTriggersOptions(source)
      ? source
      : { ...options, name: source as MotionSource | readonly MotionSource[] },
  );
}

/**
 * Whether the first argument of `useMotion` is its object form: a source is a string, a list, or an object that is a spec
 * (`keyframes`, or a `verb`) or a definition (`spec`).
 * @param value - The first argument.
 * @returns Whether it is the object form.
 */
function isTriggersOptions(value: unknown): value is UseMotionTriggers {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !('keyframes' in value || 'verb' in value || 'spec' in value)
  );
}

/** The hook behind both forms of `useMotion`. */
function useMotionTriggers<T extends MotionElement>(
  options: UseMotionTriggers,
): UseMotionReturn<T> {
  const {
    name = [],
    present = true,
    state,
    settled,
    shared,
    paused = false,
    restoreFocus,
  } = options;

  // Hydrated content reads `true` on its first render; React then re-renders with `false`.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  const hydratedAtFirstRender = useRef(hydrated).current;
  const pastFirstCommit = useRef(false);
  const sources = motionsOf(name);
  // A change of the shared identity is a change of the legacy motions, as a change of a source is.
  const key = legacyKeyOf(sources, shared);
  const latest = useRef({
    sources,
    present,
    settled,
    shared,
    paused,
    restoreFocus,
    options,
  });
  latest.current = {
    sources,
    present,
    settled,
    shared,
    paused,
    restoreFocus,
    options,
  };
  // The legacy motions of the element, and the element and key they are bound with.
  const deferred = useRef<DeferredMotion[]>([]);
  const bound = useRef<{ element: MotionElement; key: string } | null>(null);
  // The element as the last ref callback left it, read by the layout effects; cleared when the element detaches.
  const live = useRef<MotionElement | null>(null);
  // The attachment of the element: made when the ref receives the element, detached when it is released, and by nothing else.
  const attached = useRef<Attachment | undefined>(undefined);
  const enterOnAttach = useRef<boolean | undefined>(undefined);

  const [leaving, setLeaving] = useState(false);
  const [seen, setSeen] = useState(present);
  // Render-phase adjustment: keeps the element rendered in the commit where `present` turns false.
  if (seen !== present) {
    setSeen(present);
    setLeaving(!present);
  }
  const mounted = present || leaving;

  /** Binds the legacy motions on the element: one of each kind, and the loop paused while the author holds it. */
  const bindLegacy = useCallback(
    (element: MotionElement, settledNow: boolean) => {
      const current = latest.current;
      // One motion of each kind, the first listed: the core leaves the others unbound.
      const motions = motionsWhenDefined(element, current.sources, {
        present: current.present,
        settled: settledNow,
        shared: current.shared,
        restoreFocus: current.restoreFocus,
        ...(current.paused && { paused: true }),
        // In development the core reports a misspelt name, an invalid spec, an exit that holds focus, two motions of one kind.
        ...(isMotionDevelopment() && { development: true }),
      });
      deferred.current = motions;
      bound.current = {
        element,
        key: legacyKeyOf(current.sources, current.shared),
      };
      // A loop bound while the author holds it starts paused.
      if (current.paused) bindingOf(motions, 'loop')?.pause();
    },
    [],
  );

  /** Destroys the legacy motions of the element. */
  const unbindLegacy = useCallback(() => {
    deferred.current.forEach((motion) => motion.destroy());
    deferred.current = [];
    bound.current = null;
  }, []);

  /** Attaches the element with the triggers the latest render gives it; `entering` says whether a present element enters. */
  const attachTo = useCallback(
    (element: MotionElement, entering: boolean | undefined): Attachment =>
      attach(element, {
        ...triggersOf(latest.current.options, entering),
        present: latest.current.present,
      }),
    [],
  );

  const ref = useCallback(
    (element: T | null) => {
      if (!element) return;
      const current = latest.current;
      // Hydrated content is in place: it attaches without an entry, unless `settled` says otherwise.
      const settledNow =
        current.settled ?? (hydratedAtFirstRender && !pastFirstCommit.current);
      enterOnAttach.current = settledNow ? false : undefined;
      bindLegacy(element, settledNow);
      live.current = element;
      attached.current = hasTriggers(current.options)
        ? attachTo(element, enterOnAttach.current)
        : undefined;
      const stopListening = listenTo(element, () => latest.current.options);
      return () => {
        unbindLegacy();
        attached.current?.detach();
        attached.current = undefined;
        live.current = null;
        stopListening();
      };
    },
    [attachTo, bindLegacy, unbindLegacy, hydratedAtFirstRender],
  );

  // A microtask, not a plain assignment: StrictMode's immediate detach and re-attach of the ref
  // still belongs to the first commit.
  useEffect(() => {
    queueMicrotask(() => {
      pastFirstCommit.current = true;
    });
  }, []);

  // A change of the name or of the shared identity binds the legacy motions again, on the element the ref holds. It is an effect of
  // its own: the attachment is not touched, so a hover or an exit in progress goes on. The new motions plays no entry, as a change of
  // name never did.
  useLayoutEffect(() => {
    const element = live.current;
    if (element === null || bound.current?.key === key) return;
    unbindLegacy();
    bindLegacy(element, latest.current.settled ?? true);
  }, [key, bindLegacy, unbindLegacy]);

  // Each commit gives the attachment its triggers: a trigger whose value changed is attached again by `update`, the others are kept.
  // An element that has no trigger yet gets its first one here, with no entry: it was painted before.
  useLayoutEffect(() => {
    const element = live.current;
    if (element === null) return;
    if (attached.current !== undefined) {
      attached.current.update(
        triggersOf(latest.current.options, enterOnAttach.current),
      );
    } else if (hasTriggers(latest.current.options)) {
      attached.current = attachTo(element, false);
    }
  });

  // A layout effect: each motion takes the presence in the commit that shows it, so an element present again is not inert in
  // the layout effects of the components above it (one inside the element runs first). Each motion takes the presence: one not
  // defined yet keeps it for its definition. The element stays while every exit plays.
  // An element rendered with `hidden` while absent stays in the DOM: its presence follows `hidden`, as in HTML
  // (`setPresentByHidden`), so it stays displayed while its exit plays, and its neighbours make room once it is hidden.
  const appliedPresent = useRef<boolean | undefined>(undefined);
  const keptHidden = useRef(false);
  useLayoutEffect(() => {
    const changed =
      appliedPresent.current !== undefined &&
      appliedPresent.current !== present;
    appliedPresent.current = present;
    const element = bound.current?.element;
    // The presence takers: the legacy motions, and the attachment that holds the presence trigger.
    const takers: PresenceTaker[] = [
      ...deferred.current,
      ...(attached.current ? [attached.current] : []),
    ];
    if (present) {
      if (changed && keptHidden.current && element)
        void setPresentByHidden(element, true, takers);
      else for (const taker of takers) void taker.setPresent(true);
      keptHidden.current = false;
      return undefined;
    }
    if (element?.hasAttribute('hidden')) {
      keptHidden.current = true;
      // Absent from its first commit, it is bound absent: there is no exit to play.
      if (!changed) return undefined;
      let current = true;
      void setPresentByHidden(element, false, takers).then((outcome) => {
        if (current && outcome === 'finished') setLeaving(false);
      });
      return () => {
        current = false;
      };
    }
    // Without a bound presence there is no exit to wait for: the element is removed at once.
    const presenceGiven =
      deferred.current.some((motion) => motion.binding?.kind === 'presence') ||
      latest.current.options.presence !== undefined;
    if (!presenceGiven) {
      setLeaving(false);
      return undefined;
    }
    let current = true;
    void Promise.all(takers.map((taker) => taker.setPresent(false))).then(
      (outcomes) => {
        if (current && outcomes.every((outcome) => outcome === 'finished'))
          setLeaving(false);
      },
    );
    return () => {
      current = false;
    };
  }, [present]);

  // A change of `paused` pauses or plays the loop; the value read at bind is the baseline, so a bind does not repeat it.
  const previousPaused = useRef(paused);
  useEffect(() => {
    if (Object.is(previousPaused.current, paused)) return;
    previousPaused.current = paused;
    const loop = bindingOf(deferred.current, 'loop');
    if (paused) loop?.pause();
    else loop?.play();
  }, [paused]);

  const play = useCallback(
    (
      what?: MotionKind | MotionSource | TriggerReplayOf,
      playOptions?: ManualPlayOptions,
    ): MotionHandle | undefined => {
      if (what === undefined || isKind(what))
        return playListed(deferred.current, what);
      // A replay of a trigger is the attachment's own: an element that has no attachment has nothing to replay.
      if (isTriggerReplay(what)) return attached.current?.play(what);
      // A manual play on an element with no trigger attaches it, with no entry, on this first call: its handle is the attachment's.
      const element = live.current;
      if (attached.current === undefined && element !== null)
        attached.current = attachTo(element, false);
      return attached.current?.play(what, playOptions);
    },
    [attachTo],
  );

  const getBinding = useCallback(
    (kind?: MotionKind) => bindingOf(deferred.current, kind),
    [],
  );

  const binding = useCallback(
    (trigger: string) => attached.current?.binding(trigger),
    [],
  );

  // A layout effect: the commit has applied the new props (an inline width), so a layout measures them, before the paint.
  // With `states`, the attachment has just taken the new state as its app states, and nothing replays.
  const previousState = useRef(state);
  useLayoutEffect(() => {
    if (Object.is(previousState.current, state)) return;
    previousState.current = state;
    if (latest.current.options.states !== undefined) return;
    play();
  }, [state, play]);

  return { ref, mounted, play, getBinding, binding };
}

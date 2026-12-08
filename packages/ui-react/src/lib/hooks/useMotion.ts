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
  type Attachment,
  type Binding,
  deferredHandle,
  type Live,
  type ManualPlayOptions,
  type MotionElement,
  type MotionEndEvent,
  type MotionHandle,
  type MotionSource,
  type MotionStartEvent,
  type PresenceTaker,
  setPresentByHidden,
  type Target,
  type TriggerReplay,
  type Triggers,
} from '@udixio/motion';

/** The options of `useMotion`, and the props `Motion` passes to it. */
export interface UseMotionOptions {
  /** Whether the element is present. Default: true. */
  present?: boolean;
  /**
   * The app states of the element, as the `states` trigger reads them: a name, a list of names (its falsy entries name none), or
   * null. A change of it plays nothing by itself: each state listed in `states` plays its motion while it is listed.
   */
  state?: Live['state'];
  /**
   * The shared identity of the element: a layout motion morphs from the place of another element that held the same key. A change
   * of it is read by the attachment, which is not attached again.
   */
  shared?: string;
}

/** The options of `useMotion`: the triggers of `attach`, and the options every form takes. */
export interface UseMotionTriggers extends Triggers, Target, UseMotionOptions {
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
   * Plays a motion of the element now and returns its handle. With a motion (a name, a definition or a spec), it is the manual play
   * of the element's attachment: an element with no trigger is attached by this first call, with no entry, so the handle is returned
   * (undefined only while the element is not rendered). With `{ trigger }`, it replays the motion of a trigger that replays, such as
   * `change`, and returns the handle of that replay. Without an argument it plays nothing: its handle is cancelled, as the attachment's
   * is for a motion with nothing to play.
   */
  play: (
    what?: MotionSource | TriggerReplay,
    options?: ManualPlayOptions,
  ) => MotionHandle | undefined;
  /** The binding of a trigger of the element (`presence`, `hover`, `press`, `scroll` or a defined one), once its trigger is bound, which may be after its entry has loaded; undefined until then. */
  binding: <K extends string>(trigger: K) => Binding<K> | undefined;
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

/** Whether a value of `play()` is a replay of a trigger, rather than a motion. */
const isTriggerReplay = (
  what: MotionSource | TriggerReplay,
): what is TriggerReplay =>
  typeof what === 'object' && what !== null && 'trigger' in what;

const subscribe = () => () => {};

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
 * The value of `state` as the app states read it: a name, a list of names, or null. Any other value names none.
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
 * The triggers as `attach` reads them. The presence is given in its options form, which carries `enterOnAttach` when it is set: the
 * same object at each render, so that an update compares it as unchanged.
 * @param options - The triggers of the element.
 * @param enterOnAttach - Whether the element enters when it is attached: false for content painted before it was attached.
 * @returns The triggers, without `present`, which `update` keeps.
 */
function triggersOf(
  options: TriggerOptions,
  enterOnAttach: boolean | undefined,
): Attached {
  const { presence } = options;
  return {
    presence:
      presence === undefined ? undefined : presenceOf(presence, enterOnAttach),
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

/** The presence in its options form, with the element's `enterOnAttach` where the presence sets none. */
function presenceOf(
  presence: NonNullable<Triggers['presence']>,
  enterOnAttach: boolean | undefined,
): PresenceObject {
  const given: Partial<PresenceObject> = isPresenceObject(presence)
    ? presence
    : { enter: presence };
  return {
    enter: given.enter,
    exit: given.exit,
    restoreFocus: given.restoreFocus,
    flow: given.flow,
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
 * Connects a React element to one or more triggers of `@udixio/motion`, given as the props of the object.
 *
 * The hook holds no animation logic: it binds the element through the core (`attach`), tells the attachment when `present`
 * changes, and keeps the element rendered until its exits have finished. Render the element while `mounted` is true and put
 * `ref` on it. A change of a trigger prop updates the element, which is not attached again.
 *
 * @example
 * ```tsx
 * function Sheet({ open }: { open: boolean }) {
 *   const panel = useMotion({ presence: 'slide', present: open });
 *   return panel.mounted && <div ref={panel.ref}>…</div>;
 * }
 * ```
 *
 * @example
 * ```tsx
 * // A submenu that stays in the DOM, hidden while closed: its links are in the server HTML.
 * function Submenu({ open }: { open: boolean }) {
 *   const menu = useMotion({ presence: 'fade', present: open });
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
 * const item = useMotion({ presence: 'fade', layout: true, present });
 * ```
 *
 * @example
 * ```tsx
 * // A thumbnail and its detail share a key: the detail morphs out of the thumbnail.
 * const detail = useMotion({ layout: true, shared: `pic-${id}` });
 * ```
 *
 * @example
 * ```tsx
 * // A spinner that turns while loading and holds still otherwise: a loop pauses by itself out of view.
 * const spinner = useMotion({ loop: { motion: 'rotate', paused: !loading } });
 * ```
 *
 * @devx
 * - `mounted` stays true while an exit plays, so the element is removed only once the exit has finished. Do not unmount it yourself
 *   on `present`.
 * - An element rendered with `hidden={!present}` stays in the DOM, as in HTML: when `present` turns false it stays displayed while
 *   its exit plays, then `hidden` hides it and its neighbours make room; when it turns true, the entry plays. Use it for navigation
 *   and content, whose links and text must be in the server HTML; render transient UI with `mounted`.
 * - Hydrated server content is treated as already in place, so the first attach plays no entry; a later remount plays it. A presence
 *   given with `enterOnAttach: false` keeps the same rule for an element that is not hydrated.
 * - A replay is `play({ trigger })` on the controls; a change of `state` plays nothing.
 * @limitations
 * - The element must accept a `ref` that is a DOM element. A component that does not forward its ref cannot be animated.
 * - The motion is bound to the element itself, not to its children.
 */
export function useMotion<T extends MotionElement = HTMLElement>(
  options: UseMotionTriggers,
): UseMotionReturn<T> {
  const { present = true } = options;

  // Hydrated content reads `true` on its first render; React then re-renders with `false`.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  const hydratedAtFirstRender = useRef(hydrated).current;
  const pastFirstCommit = useRef(false);
  const latest = useRef({ present, options });
  latest.current = { present, options };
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
      // Hydrated content is in place: it attaches without an entry, unless its presence says otherwise.
      enterOnAttach.current =
        hydratedAtFirstRender && !pastFirstCommit.current ? false : undefined;
      live.current = element;
      // Listening first: the attach plays an entry at once, and its motion-start and motion-end must reach the callbacks.
      const stopListening = listenTo(element, () => latest.current.options);
      attached.current = hasTriggers(current.options)
        ? attachTo(element, enterOnAttach.current)
        : undefined;
      return () => {
        attached.current?.detach();
        attached.current = undefined;
        live.current = null;
        stopListening();
      };
    },
    [attachTo, hydratedAtFirstRender],
  );

  // A microtask, not a plain assignment: StrictMode's immediate detach and re-attach of the ref
  // still belongs to the first commit.
  useEffect(() => {
    queueMicrotask(() => {
      pastFirstCommit.current = true;
    });
  }, []);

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

  // A layout effect: each trigger takes the presence in the commit that shows it, so an element present again is not inert in
  // the layout effects of the components above it (one inside the element runs first). The element stays while its exit plays.
  // An element rendered with `hidden` while absent stays in the DOM: its presence follows `hidden`, as in HTML
  // (`setPresentByHidden`), so it stays displayed while its exit plays, and its neighbours make room once it is hidden.
  const appliedPresent = useRef<boolean | undefined>(undefined);
  const keptHidden = useRef(false);
  useLayoutEffect(() => {
    const changed =
      appliedPresent.current !== undefined &&
      appliedPresent.current !== present;
    appliedPresent.current = present;
    const element = live.current;
    const takers: PresenceTaker[] = attached.current ? [attached.current] : [];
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
    // Without a presence there is no exit to wait for: the element is removed at once.
    if (latest.current.options.presence === undefined) {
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

  const play = useCallback(
    (
      what?: MotionSource | TriggerReplay,
      playOptions?: ManualPlayOptions,
    ): MotionHandle | undefined => {
      // Without a motion or a trigger there is nothing to play: the handle is cancelled, as `Attachment.play` gives for that.
      if (what === undefined) {
        const { handle } = deferredHandle();
        handle.cancel();
        return handle;
      }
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

  const binding = useCallback(
    <K extends string>(trigger: K) => attached.current?.binding(trigger),
    [],
  );

  return { ref, mounted, play, binding };
}

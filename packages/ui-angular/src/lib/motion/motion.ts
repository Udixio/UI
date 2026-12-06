import { isPlatformServer } from '@angular/common';
import {
  Directive,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  booleanAttribute,
  effect,
  inject,
  input,
  output,
  untracked,
  type AnimationCallbackEvent,
  type OnDestroy,
  type OnInit,
} from '@angular/core';
import {
  attach,
  isMotionDevelopment,
  motionsWhenDefined,
  listedTarget,
  onMotionDefined,
  presenceMarkTaking,
  playListed,
  setPresentByHidden,
  type Attached,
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
  type PresenceTaker,
  type Target,
  type TriggerReplay,
  type Triggers,
} from '@udixio/motion';

/** Identifies a source: a name, the name of a definition, or the content of a raw spec. */
const sourceKey = (source: MotionSource): string =>
  typeof source === 'string'
    ? source
    : 'name' in source
      ? source.name
      : JSON.stringify(source);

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

/** The layout trigger as its input gives it: the bare attribute, or `true`, is the flight of the element; `false` is none. */
const layoutOf = (
  value: Triggers['layout'] | boolean | '' | undefined,
): Triggers['layout'] | undefined =>
  value === '' || value === true ? true : value === false ? undefined : value;

/** `udxChange` with `udxChangeWatch`: the watch joins the options of the trigger, and a motion alone becomes `{ motion, watch }`. */
const changeWith = (
  change: Triggers['change'],
  watch: unknown,
): Triggers['change'] => {
  if (change === undefined || watch === undefined) return change;
  return typeof change === 'object' && 'motion' in change
    ? { ...change, watch }
    : { motion: change, watch };
};

/** `udxLayout` with `udxLayoutWatch`: the watch joins the options of the flight, and `true` becomes `{ watch }`. */
const layoutWith = (
  layout: Triggers['layout'],
  watch: unknown,
): Triggers['layout'] =>
  layout === undefined || watch === undefined
    ? layout
    : { ...(layout === true ? {} : layout), watch };

/** A presence in its options form: `{ enter, exit }` with its options, rather than a motion (a name, a definition or a spec). */
type PresenceForm = Exclude<NonNullable<Triggers['presence']>, MotionSource>;

const isPresenceForm = (
  presence: NonNullable<Triggers['presence']>,
): presence is PresenceForm =>
  typeof presence === 'object' &&
  !(
    'keyframes' in presence ||
    'verb' in presence ||
    'spec' in presence ||
    'name' in presence
  );

/** The `restoreFocus` of a presence: an element, or a function read when the exit starts. */
type RestoreFocus = PresenceForm['restoreFocus'];

/**
 * The presence in its options form, with the element's `restoreFocus` and `enterOnAttach` where the presence sets none. The same
 * content at each render, so that an update compares it as unchanged.
 */
const presenceOf = (
  presence: Triggers['presence'],
  restoreFocus: RestoreFocus,
  enterOnAttach: boolean | undefined,
): Triggers['presence'] => {
  if (presence === undefined) return undefined;
  const form: PresenceForm = isPresenceForm(presence)
    ? presence
    : { enter: presence };
  return {
    ...form,
    restoreFocus: form.restoreFocus ?? restoreFocus,
    enterOnAttach: form.enterOnAttach ?? enterOnAttach,
  };
};

/** The kind words of `play()`: each plays the legacy binding of that kind. */
const KIND_WORDS: readonly MotionKind[] = [
  'presence',
  'emphasis',
  'layout',
  'view',
  'loop',
];

/** Whether a value of `play()` is a kind word, rather than a motion or a replay of a trigger. */
const isKind = (
  what: MotionKind | MotionSource | TriggerReplay,
): what is MotionKind =>
  typeof what === 'string' && (KIND_WORDS as readonly string[]).includes(what);

/** Whether a value of `play()` is a replay of a trigger, rather than a motion or a kind. */
const isTriggerReplay = (
  what: MotionKind | MotionSource | TriggerReplay,
): what is TriggerReplay =>
  typeof what === 'object' && what !== null && 'trigger' in what;

/** The triggers as the inputs give them, with the `restoreFocus` of the presence read apart: it joins the presence when attached. */
type TriggersNow = Attached & { readonly restoreFocus: RestoreFocus };

/** The value of `udxMotionState` as the app states read it: a name, a list of names, or null. Any other value names none. */
const appStatesOf = (state: unknown): Live['state'] =>
  typeof state === 'string' || state === null || Array.isArray(state)
    ? (state as Live['state'])
    : undefined;

/** Whether the element has a trigger, and so an attachment: the target and the app-state value alone attach nothing. */
const hasTriggers = (triggers: Attached): boolean =>
  [
    triggers.presence,
    triggers.change,
    triggers.inView,
    triggers.hover,
    triggers.focus,
    triggers.press,
    triggers.scroll,
    triggers.pointer,
    triggers.loop,
    triggers.layout,
    triggers.states,
    triggers.triggers,
  ].some((trigger) => trigger !== undefined && trigger !== null);

/**
 * Plays motions on the element it sits on, from `@udixio/motion`: a named motion with `udxMotion`, or the triggers of the element, each on
 * its own input, which the core attaches and then updates in place.
 *
 * @status beta
 * @devx
 * - Give each trigger its input, named after it: `<li udxPresence="rise" udxLayout udxMotionStagger="normal">`, or
 *   `<button udxPress="dip" [udxHover]="{ keyframes: { y: -2 } }">`. A value is a motion (a name, a definition or a spec), or the object
 *   form with the options of its trigger. A change of an input updates the element in place: a hover held through it survives.
 * - `udxChangeWatch` and `udxLayoutWatch` are the options that change alone: a change of the value they watch replays the change, or
 *   re-plans the flight. Each joins the trigger it belongs to, so it binds nothing without that trigger.
 * - `udxMotionStates` names the app states of the element, each with its motion, and `udxMotionState` the names that are active: a change
 *   moves the states and replays nothing.
 * - `udxMotionStagger` and `udxMotionSplit` are the target of the element: they are read with a trigger, and attach nothing on their own.
 * - `(udxMotionStart)` and `(udxMotionEnd)` relay the `motion-start` and `motion-end` events the core dispatches on the element.
 * - Until the old model goes (5c), `udxMotion` and the bindings below keep their meaning.
 * - Put it on what enters and leaves: `@if (open()) { <div udxMotion="slide">…</div> }`.
 *   Angular keeps the element until the exit has played, then removes it.
 * - For a node the template keeps in the DOM, bind `[udxMotionPresent]`: the
 *   exit plays when it turns `false`, then `hidden` hides the node, and the
 *   entry plays when it turns `true`, as for an HTML element with `hidden` and
 *   `data-motion`. Navigation and content (menus, tab panels, accordions) take
 *   it, so that their links and text are in the server HTML; transient UI
 *   (toasts, dialogs, list items) goes in an `@if`.
 * - Without `udxMotionStates`, bind `[udxMotionState]` to the value that changes: each change calls
 *   `play()` without a kind, so the first listed motion that is not a presence
 *   plays. `<button udxMotion="press" [udxMotionState]="count()">` replays the
 *   press; `<div udxMotion="reflow" [udxMotionState]="wide()" [style.width.px]="wide() ? 480 : 240">`
 *   moves once the new width is rendered.
 * - For a replay from a control, export the directive:
 *   `<div udxMotion="press" #m="udxMotion">` and `(click)="m.play()"`;
 *   `m.play('layout')` plays the binding of a kind.
 * - Several motions can share one element, as names separated by spaces or as a
 *   list: `<li udxMotion="fade reflow">` enters and leaves with its presence, and
 *   follows its neighbours with its layout. One motion of each kind: of two names
 *   of one kind, such as `"fade slide"`, the first listed is bound and the other is
 *   ignored, reported in development.
 * - A layout can share an identity with `[udxMotionShared]`: a thumbnail and its
 *   detail that share `'pic-' + id` morph into each other, as in
 *   `<img udxMotion="reflow" [udxMotionShared]="'pic-' + id">`.
 * - A loop pauses by itself out of view. `[udxMotionPaused]` holds it for the
 *   author too, as in `<span udxMotion="rotate" [udxMotionPaused]="!loading()">`;
 *   a `pause: 'control'` loop needs a visible control that sets it.
 * - On a Udixio component (`<udx-card udxMotion="fade" [udxMotionPresent]="open()">`),
 *   the host carries the state and the component's root the pixels: `hidden`,
 *   the presence mark and `inert` go on the host, the motion moves its root. The
 *   host is declared with no box (`data-motion-box="child"`) and is
 *   `display: contents` by a class that yields to `[hidden]`, so an absent host
 *   is hidden in the server HTML too. A host of your own takes the same two.
 * - The directive holds no animation of its own: the motion is defined and
 *   timed by `@udixio/motion`.
 * @a11y
 * - An exit keeps the element in the accessibility tree until it has played,
 *   and the core makes it `inert` meanwhile.
 * - With focus inside, an exit moves it to `[udxMotionRestoreFocus]` first, so
 *   the focus is not lost (WCAG 2.4.3); without that target the element stays
 *   focusable until focus leaves it.
 * @limitations
 * - Opened again while its exit plays, an `@if` element is a new element: Angular removes the leaving one, so that exit is cut, not reversed.
 * - Angular destroys the directive when an `@if` removes its element, before the exit starts: the `(udxMotionStart)` and `(udxMotionEnd)` outputs do not relay that exit, and a `(motion-end)` binding in the template goes with the view. Read that exit on the element with `addEventListener`.
 * - Content rendered by the server is marked present, so it does not replay its
 *   entry on hydration; `udxMotionSettled` still skips the entry of other content.
 * - A leave inside a child component's template follows Angular's own rule:
 *   apply the directive on the child host in the parent template.
 */
@Directive({
  selector:
    '[udxMotion], [udxPresence], [udxChange], [udxInView], [udxHover], [udxFocus], [udxPress], [udxScroll], [udxPointer], [udxLoop], [udxLayout], [udxMotionStates], [udxMotionTriggers]',
  standalone: true,
  exportAs: 'udxMotion',
  host: {
    '(animate.leave)': 'leave($event)',
    '(motion-start)': 'onMotionStart($event)',
    '(motion-end)': 'onMotionEnd($event)',
  },
})
export class Motion implements OnInit, OnDestroy {
  /** The motion: the name of a defined motion, a definition, or a raw spec. A list of them, or names separated by spaces, binds one of each kind, the first listed. Optional: a trigger alone attaches the element. */
  readonly source = input<MotionSource | readonly MotionSource[] | undefined>(
    undefined,
    { alias: 'udxMotion' },
  );
  /**
   * Whether the element is present. The element stays in the DOM: `false` plays its exit, the element staying displayed
   * until the exit has finished, then `hidden` hides it; `true` removes `hidden` and plays its entry. An element absent
   * from its first render is `hidden` at once, in the server HTML too, so its content stays indexable. While it stays
   * `true`, the element's own `hidden` is left to the author.
   */
  readonly present = input(true, {
    alias: 'udxMotionPresent',
    transform: booleanAttribute,
  });
  /** A value whose change calls `play()` without a kind: the first listed motion that is not a presence plays. */
  readonly state = input<unknown>(undefined, { alias: 'udxMotionState' });
  /** Skips the entry of an element that is already present, such as after server rendering. */
  readonly settled = input(false, {
    alias: 'udxMotionSettled',
    transform: booleanAttribute,
  });
  /** The shared identity: a layout motion morphs from the place of another element that held the same key. A change binds the element again. */
  readonly shared = input<string | undefined>(undefined, {
    alias: 'udxMotionShared',
  });
  /** Holds a loop while true and plays it again when false: a loop pauses by itself out of view, and this holds it for the author too (WCAG 2.2.2). Ignored without a loop. */
  readonly paused = input(false, {
    alias: 'udxMotionPaused',
    transform: booleanAttribute,
  });
  /** Where focus goes when an exit starts with focus inside the element: an element, or a function that gives one then. Read when the element binds. `false`, for a swipe of `udxMotionGesture` that reads the same input, gives an exit no target. */
  readonly restoreFocus = input<BindOptions['restoreFocus'] | false>(
    undefined,
    { alias: 'udxMotionRestoreFocus' },
  );

  /** The presence of the element: a motion, or `{ enter, exit }` with its options, as the presence trigger takes it. */
  readonly presence = input<Triggers['presence']>(undefined, {
    alias: 'udxPresence',
  });
  /** The `change` trigger: each change of its watch plays the motion. The watch alone is `udxChangeWatch`. */
  readonly change = input<Triggers['change']>(undefined, {
    alias: 'udxChange',
  });
  /** The value `udxChange` watches: a live option, merged into the trigger, which attaches nothing again. */
  readonly udxChangeWatch = input<unknown>(undefined);
  /** The `in-view` trigger: the element entering the view plays the motion. */
  readonly inView = input<Triggers['inView']>(undefined, {
    alias: 'udxInView',
  });
  /** The `hover` trigger: a state, held while the pointer is over the element. */
  readonly hover = input<Triggers['hover']>(undefined, { alias: 'udxHover' });
  /** The `focus` trigger: a state, held while keyboard focus is on the element. */
  readonly focus = input<Triggers['focus']>(undefined, { alias: 'udxFocus' });
  /** The `press` trigger: a state, held while the press on the element lasts. */
  readonly press = input<Triggers['press']>(undefined, { alias: 'udxPress' });
  /** The `scroll` trigger: the progress of a scroll over the element, or over its container, drives the motion. */
  readonly scroll = input<Triggers['scroll']>(undefined, {
    alias: 'udxScroll',
  });
  /** The `pointer` trigger: the place of the pointer over an area drives the motion. */
  readonly pointer = input<Triggers['pointer']>(undefined, {
    alias: 'udxPointer',
  });
  /** The `loop` trigger: the motion repeats while the loop runs. Its `paused` changes with the object, so it has no input of its own. */
  readonly loop = input<Triggers['loop']>(undefined, { alias: 'udxLoop' });
  /** The `layout` trigger: the flight of the element when its box moves. The bare attribute, or `true`, is the flight. */
  readonly layout = input<
    Triggers['layout'] | undefined,
    Triggers['layout'] | boolean | '' | undefined
  >(undefined, { alias: 'udxLayout', transform: layoutOf });
  /** The value `udxLayout` watches: a live option, merged into the flight, which re-plans it and attaches nothing again. */
  readonly udxLayoutWatch = input<unknown>(undefined);
  /** The app states of the element: each name, with the motion it plays while `udxMotionState` lists it. */
  readonly states = input<Triggers['states']>(undefined, {
    alias: 'udxMotionStates',
  });
  /** The defined triggers of the element, by name. */
  readonly triggers = input<Triggers['triggers']>(undefined, {
    alias: 'udxMotionTriggers',
  });
  /** The cascade of the element among the elements that start with it: a step, and where it starts. */
  readonly stagger = input<Target['stagger']>(undefined, {
    alias: 'udxMotionStagger',
  });
  /** The pieces the element's event plays go to: its characters, words or lines. */
  readonly split = input<Target['split']>(undefined, {
    alias: 'udxMotionSplit',
  });
  /** The start of a motion of the element, once per transition: the `motion-start` the core dispatches on it. */
  readonly udxMotionStart = output<MotionStartEvent>();
  /** The end of a motion of the element, once per transition: the `motion-end` the core dispatches on it. */
  readonly udxMotionEnd = output<MotionEndEvent>();

  private readonly host = inject(ElementRef<MotionElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private deferred: DeferredMotion[] = [];
  /** Stops waiting for a definition that settles the server's presence mark (`settleServerMark`). */
  private stopMarkWait: (() => void) | undefined;
  private boundKey?: string;
  private leaving = false;
  private released = false;
  private stateRead = false;
  private attachment?: Attachment;
  private attachedEnterOnAttach?: boolean;
  private renderedOnce = false;
  private previousState: unknown;

  /**
   * The core binding of a kind, once bound. Without a kind, the binding `play()` without a kind plays: the first listed motion that is
   * not a presence, else the presence.
   * @param kind - The kind of the binding, or none.
   * @returns The binding, or undefined while none is bound.
   */
  bindingOf(kind?: MotionKind): MotionBinding | undefined {
    const bindings = this.deferred.map((each) => each.binding);
    return kind === undefined
      ? listedTarget(bindings)
      : listedTarget(bindings, kind);
  }

  /**
   * The core binding of a trigger of the element, once it is attached: undefined while the element holds no such trigger, and while the
   * trigger waits for its motion or its entry.
   * @param trigger - The name of the trigger, such as `change`.
   * @returns The binding of the trigger.
   */
  binding(trigger: string): Binding | undefined {
    return this.attachment?.binding(trigger);
  }

  constructor() {
    // Browser only, after the host has rendered. A source change rebinds; the
    // new bindings start settled, so a rebind does not replay the entry.
    afterRenderEffect(() => {
      const sources = motionsOf(this.source() ?? []);
      const shared = this.shared();
      // A change of the shared identity is a change of the binding, as a change of a source is.
      const key = JSON.stringify([sources.map(sourceKey), shared ?? null]);
      if (key === this.boundKey) return;
      untracked(() => {
        const rebinding = this.boundKey !== undefined;
        this.deferred.forEach((each) => each.destroy());
        const present = this.present();
        // A rebinding is in place; server-rendered content is marked present, and the core binds a marked element settled.
        const settled = rebinding || this.settled() ? true : undefined;
        const paused = this.paused();
        // `false` is for a swipe of `udxMotionGesture` (the same input): an exit has no target then.
        const restoreFocus = this.restoreFocus() || undefined;
        // One motion of each kind, the first listed: the core leaves the others unbound.
        this.deferred = motionsWhenDefined(this.host.nativeElement, sources, {
          present,
          settled,
          shared,
          restoreFocus,
          ...(paused && { paused: true }),
          // In development the core reports a misspelt name, an invalid spec, an exit that holds focus, two motions of one kind.
          ...(isMotionDevelopment() && { development: true }),
        });
        // A loop bound while the author holds it starts paused.
        if (this.paused()) this.bindingOf('loop')?.pause();
        this.settleServerMark(sources);
        this.boundKey = key;
      });
    });

    // The triggers of the element, as its inputs give them: attached the first time one is given, updated at each change after. It runs
    // after the legacy binding above, so that a legacy motion of the same kind gives way to a trigger, as the core decides.
    afterRenderEffect(() => {
      // No attach on the server: the server renders the marks, and the browser attaches the triggers.
      if (isPlatformServer(this.platformId)) return;
      const triggers = this.triggersNow();
      untracked(() => {
        // Released: the element is leaving, and nothing is attached to it again.
        if (this.released) return;
        if (this.attachment !== undefined) {
          this.attachment.update(
            this.triggersFor(triggers, this.attachedEnterOnAttach),
          );
        } else if (hasTriggers(triggers)) {
          this.attachedEnterOnAttach = this.enterOnAttachNow();
          this.attachment = attach(this.host.nativeElement, {
            ...this.triggersFor(triggers, this.attachedEnterOnAttach),
            present: this.present(),
          });
        }
      });
      this.renderedOnce = true;
    });

    // A change of udxMotionPaused pauses or plays the loop. The first run is the value the binding read at bind, so it does nothing.
    let pausedRead = false;
    effect(() => {
      const paused = this.paused();
      if (!pausedRead) {
        pausedRead = true;
        return;
      }
      untracked(() => {
        const loop = this.bindingOf('loop');
        if (paused) loop?.pause();
        else loop?.play();
      });
    });

    // Declared after the binding effect, so the bindings it reads are the ones
    // just made. The core ignores a value it already has.
    // Each motion takes the presence: one not defined yet keeps it for its definition.
    // A change follows `hidden`, as in HTML (`setPresentByHidden`): the host stays
    // displayed while its exit plays, then `hidden` hides it; the entry removes it.
    let appliedPresent: boolean | undefined;
    afterRenderEffect(() => {
      const present = this.present();
      const changed =
        appliedPresent !== undefined && appliedPresent !== present;
      appliedPresent = present;
      untracked(() => {
        if (changed)
          void setPresentByHidden(
            this.host.nativeElement,
            present,
            this.presenceTakers(),
          );
        else for (const each of this.deferred) void each.setPresent(present);
      });
    });

    // After the render that applies the change, so that a layout measures the host's new style (`[style.width.px]`).
    afterRenderEffect(() => {
      const state = this.state();
      if (!this.stateRead) {
        this.stateRead = true;
        this.previousState = state;
        return;
      }
      if (Object.is(state, this.previousState)) return;
      this.previousState = state;
      // With `udxMotionStates` the app states take the change, and no motion replays.
      untracked(() => {
        if (this.states() === undefined) this.play();
      });
    });
  }

  ngOnInit(): void {
    const element = this.host.nativeElement;
    // Rendered on the server, a present element is marked, so that the browser binds it settled: a presence marks its phase at rest, and
    // a legacy motion (`udxMotion`) its presence, when a presence of the list takes the mark (`presenceMarkTaking`).
    const source = this.source();
    if (isPlatformServer(this.platformId) && this.present()) {
      if (this.presence() !== undefined)
        element.setAttribute('data-motion-phase', 'rest');
      if (
        source !== undefined &&
        presenceMarkTaking(element, motionsOf(source)) !== 'none'
      )
        element.setAttribute('data-motion-presence', 'present');
    }
    // An absent element is hidden from its first render, the server's included: it stays in the DOM, and plays no exit.
    if (!this.present() && !element.hasAttribute('hidden'))
      element.setAttribute('hidden', '');
  }

  /**
   * Plays a motion of the element now and returns its handle. Nothing, or a kind word, plays the legacy binding of that kind (with
   * nothing given, the first listed motion that is not a presence): an emphasis replays, a reveal replays from its first frame, a layout
   * compares and moves now, a loop resumes. A presence is shown or hidden with `[udxMotionPresent]`, so it plays nothing here. `{ trigger }`
   * replays a trigger of the element (such as `change`) through its attachment. A motion (a name, a definition or a spec) is a manual
   * play: an element with no attachment is attached first, with no entry, and plays it. When nothing bound matches while a listed name is
   * not defined yet, it returns undefined and plays once that motion is defined.
   * @param what - A kind word, a motion, or `{ trigger }`; none plays the first listed motion that is not a presence.
   * @param options - The options of a manual play: what happens to its claims when it ends.
   * @returns The handle of the play, or undefined when nothing plays.
   */
  play(
    what?: MotionKind | MotionSource | TriggerReplay,
    options?: ManualPlayOptions,
  ): MotionHandle | undefined {
    if (what === undefined || isKind(what))
      return playListed(this.deferred, what);
    // A replay of a trigger is the attachment's own: an element with no attachment has nothing to replay.
    if (isTriggerReplay(what)) return this.attachment?.play(what);
    // The first manual play of an element with no attachment attaches it with no entry: the handle is the attachment's.
    if (this.attachment === undefined && !this.released) {
      this.attachedEnterOnAttach = false;
      this.attachment = attach(this.host.nativeElement, {
        ...this.triggersFor(this.triggersNow(), false),
        present: this.present(),
      });
    }
    return this.attachment?.play(what, options);
  }

  /** The triggers of the element as its inputs give them now: every key, at each call, and the `restoreFocus` of the presence apart. */
  private triggersNow(): TriggersNow {
    return {
      presence: this.presence(),
      restoreFocus: this.restoreFocus() || undefined,
      change: changeWith(this.change(), this.udxChangeWatch()),
      inView: this.inView(),
      hover: this.hover(),
      focus: this.focus(),
      press: this.press(),
      scroll: this.scroll(),
      pointer: this.pointer(),
      loop: this.loop(),
      layout: layoutWith(this.layout(), this.udxLayoutWatch()),
      states: this.states(),
      triggers: this.triggers(),
      state: appStatesOf(this.state()),
      stagger: this.stagger(),
      split: this.split(),
      shared: this.shared(),
    };
  }

  /** The triggers as the attachment takes them: the presence in its options form, with the given `enterOnAttach`. */
  private triggersFor(
    triggers: TriggersNow,
    enterOnAttach: boolean | undefined,
  ): Attached {
    const { restoreFocus, ...rest } = triggers;
    return {
      ...rest,
      presence: presenceOf(rest.presence, restoreFocus, enterOnAttach),
    };
  }

  /**
   * Whether an element attached now enters: false for content painted before it was attached (a server-rendered element marked at rest),
   * for a trigger given after the first render, and for `udxMotionSettled`; undefined otherwise, which is the default: it enters.
   */
  private enterOnAttachNow(): boolean | undefined {
    const painted =
      this.host.nativeElement.getAttribute('data-motion-phase') === 'rest';
    return this.renderedOnce || painted || this.settled() ? false : undefined;
  }

  /** The takers of the presence of the element: its legacy bindings, then its attachment when its triggers hold a presence. */
  private presenceTakers(): PresenceTaker[] {
    return [...this.deferred, ...this.presenceAttachment()];
  }

  /** Relays the start of a motion of the element: the `motion-start` the core dispatches on it. */
  protected onMotionStart(event: Event): void {
    this.udxMotionStart.emit(event as MotionStartEvent);
  }

  /** Relays the end of a motion of the element: the `motion-end` the core dispatches on it. */
  protected onMotionEnd(event: Event): void {
    this.udxMotionEnd.emit(event as MotionEndEvent);
  }

  ngOnDestroy(): void {
    if (this.deferred.length === 0 && this.attachment === undefined) return;
    // Angular may destroy the directive before or after it calls `leave`. A
    // destroy would cancel a running exit, so the binding is released a
    // macrotask later, after the tick in which Angular calls `leave`.
    setTimeout(() => {
      if (!this.leaving) this.release();
    });
  }

  /**
   * Angular calls this before it removes the element, and the removal waits for `animationComplete()`. The exit of the presence plays
   * first: the takers are the legacy presence binding and the attachment, when its triggers hold a presence. Each exit is awaited, and
   * no exit rejects. An element with no presence is removed at once.
   */
  protected leave(event: AnimationCallbackEvent): void {
    const takers = this.released ? [] : this.leaveTakers();
    // The bindings are released before the element is allowed to leave: a shared element keeps its box in flight, which is read from the page.
    if (takers.length === 0) {
      this.release();
      event.animationComplete();
      return;
    }
    this.leaving = true;
    void Promise.allSettled(takers.map((each) => each.setPresent(false))).then(
      () => {
        this.release();
        event.animationComplete();
      },
    );
  }

  /** The bindings a leave waits for: the legacy presence binding, then the attachment when its triggers hold a presence. */
  private leaveTakers(): PresenceTaker[] {
    const legacy = this.bindingOf('presence');
    return legacy === undefined
      ? this.presenceAttachment()
      : [legacy, ...this.presenceAttachment()];
  }

  /** The attachment as a presence taker, when its triggers hold a presence: an attachment without one has no exit to wait for. */
  private presenceAttachment(): PresenceTaker[] {
    return this.attachment !== undefined && this.presence() !== undefined
      ? [this.attachment]
      : [];
  }

  /**
   * Settles the presence mark the server wrote, in the two cases the server could not: a name of the list that was not defined on the
   * server, which may define a presence, and a presence that a component reserves on its box, which its controller does in the browser.
   * The core says whether a presence of the list takes the mark (`presenceMarkTaking`): one that takes none leaves it, and the mark goes;
   * while a name waits for its definition, the mark waits with it.
   * @param sources - The motions of the list, as bound.
   */
  private settleServerMark(sources: readonly MotionSource[]): void {
    this.stopMarkWait?.();
    this.stopMarkWait = undefined;
    if (this.released) return;
    const element = this.host.nativeElement;
    if (element.getAttribute('data-motion-presence') !== 'present') return;
    const taking = presenceMarkTaking(element, sources);
    // The core binds a defined motion before this listener runs: its own was registered with the list.
    if (taking === 'waiting')
      this.stopMarkWait = onMotionDefined(() => this.settleServerMark(sources));
    else if (taking === 'none') element.removeAttribute('data-motion-presence');
  }

  private release(): void {
    if (this.released) return;
    this.released = true;
    this.stopMarkWait?.();
    this.stopMarkWait = undefined;
    this.deferred.forEach((each) => each.destroy());
    this.attachment?.detach();
    this.attachment = undefined;
  }
}

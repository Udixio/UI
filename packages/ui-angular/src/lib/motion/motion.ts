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
  playListed,
  setPresentByHidden,
  type Attached,
  type Attachment,
  type BindOptions,
  type DeferredMotion,
  type Live,
  type MotionBinding,
  type MotionElement,
  type MotionEndEvent,
  type MotionHandle,
  type MotionKind,
  type MotionSource,
  type MotionStartEvent,
  type Target,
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

/** The presence with the element's `enterOnAttach`, where the presence sets none. */
const withEnterOnAttach = (
  presence: Triggers['presence'],
  enterOnAttach: boolean | undefined,
): Triggers['presence'] => {
  if (presence === undefined) return undefined;
  const form: PresenceForm = isPresenceForm(presence)
    ? presence
    : { enter: presence };
  return { ...form, enterOnAttach: form.enterOnAttach ?? enterOnAttach };
};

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
 * - A `udxPresence` leaves at once for now: its exit is not wired yet, so the element is removed as its `@if` removes it.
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
  private boundKey?: string;
  private leaving = false;
  private released = false;
  private stateRead = false;
  private attachment?: Attachment;
  private attachedEnterOnAttach?: boolean;
  private renderedOnce = false;
  private previousState: unknown;

  /**
   * The core binding (handle: pause, reverse, seek), once bound: the one `play()` without a kind plays, the first listed motion
   * that is not a presence, else the presence.
   */
  get binding(): MotionBinding | undefined {
    return listedTarget(this.deferred.map((each) => each.binding));
  }

  /** The core binding of a kind, once bound. */
  bindingOf(kind: MotionKind): MotionBinding | undefined {
    return listedTarget(
      this.deferred.map((each) => each.binding),
      kind,
    );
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
        this.boundKey = key;
      });
    });

    // The triggers of the element, as its inputs give them: attached the first time one is given, updated at each change after. It runs
    // after the legacy binding above, so that a legacy motion of the same kind gives way to a trigger, as the core decides.
    afterRenderEffect(() => {
      const triggers = this.triggersNow();
      untracked(() => {
        // Released: the element is leaving, and nothing is attached to it again.
        if (this.released) return;
        if (this.attachment !== undefined) {
          this.attachment.update({
            ...triggers,
            presence: withEnterOnAttach(
              triggers.presence,
              this.attachedEnterOnAttach,
            ),
          });
        } else if (hasTriggers(triggers)) {
          // A trigger given after the first render finds the element painted already: it attaches with no entry.
          this.attachedEnterOnAttach = this.renderedOnce ? false : undefined;
          this.attachment = attach(this.host.nativeElement, {
            ...triggers,
            presence: withEnterOnAttach(
              triggers.presence,
              this.attachedEnterOnAttach,
            ),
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
            this.deferred,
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
    // Rendered on the server, a present element is marked, so that the browser binds it settled.
    if (isPlatformServer(this.platformId) && this.present())
      this.host.nativeElement.setAttribute('data-motion-presence', 'present');
    // An absent element is hidden from its first render, the server's included: it stays in the DOM, and plays no exit.
    if (!this.present() && !this.host.nativeElement.hasAttribute('hidden'))
      this.host.nativeElement.setAttribute('hidden', '');
  }

  /**
   * Plays a motion of the host and returns its handle: with a kind, the binding of that kind; without one, the first listed
   * motion that is not a presence. An emphasis replays, a reveal replays from its first frame, a layout compares and moves
   * now, a loop resumes. A scrub follows the scroll and a presence is shown or hidden with `[udxMotionPresent]`: their
   * `play()` plays nothing and returns undefined, reported in development. When nothing bound matches while a listed name is
   * not defined yet, it returns undefined and plays once that motion is defined.
   */
  play(kind?: MotionKind): MotionHandle | undefined {
    return playListed(this.deferred, kind);
  }

  /** The triggers, the target and the app states of the element as its inputs give them now: every key, at each call. */
  private triggersNow(): Attached {
    return {
      presence: this.presence(),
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

  /** Angular calls this before it removes the element; the removal waits for `animationComplete()`. */
  protected leave(event: AnimationCallbackEvent): void {
    const binding = this.released ? undefined : this.bindingOf('presence');
    // The bindings are released before the element is allowed to leave: a shared element keeps its box in flight, which is read from the page.
    if (!binding) {
      this.release();
      event.animationComplete();
      return;
    }
    this.leaving = true;
    void binding.setPresent(false).then(() => {
      this.release();
      event.animationComplete();
    });
  }

  private release(): void {
    if (this.released) return;
    this.released = true;
    this.deferred.forEach((each) => each.destroy());
    this.attachment?.detach();
    this.attachment = undefined;
  }
}

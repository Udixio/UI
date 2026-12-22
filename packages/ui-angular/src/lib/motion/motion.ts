import { isPlatformServer } from '@angular/common';
import {
  Directive,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  booleanAttribute,
  inject,
  input,
  output,
  untracked,
  type AnimationCallbackEvent,
  type AfterViewInit,
  type InputSignal,
  type OnDestroy,
  type OnInit,
} from '@angular/core';
import {
  attach,
  isMotionSource,
  setPresentByHidden,
  type Attached,
  type Attachment,
  type Binding,
  type Live,
  type ManualPlayOptions,
  type MotionElement,
  type MotionEndEvent,
  type MotionHandle,
  type MotionSource,
  type MotionStartEvent,
  type PresenceTaker,
  type Target,
  type TriggerReplay,
  type Triggers,
} from '@udixio/motion';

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
  typeof presence === 'object' && !isMotionSource(presence);

/**
 * Whether the element gives a box to its presence, read from the markup alone (a server render reads no style and no reservation).
 * It walks the box as the engine's `declaredBox` does: an element declared `child` gives its box to its marked child, else to its first
 * child, and a child declared `child` gives it on in turn. The box found gives none when it is marked `none`.
 */
const givesBox = (element: Element): boolean => {
  let box = element;
  while (box.getAttribute('data-motion-box') === 'child') {
    const children = Array.from(box.children);
    const next =
      children.find((child) => child.hasAttribute('data-motion-box')) ??
      children[0];
    // A `child` with no child is its own box.
    if (next === undefined) return true;
    box = next;
  }
  return box.getAttribute('data-motion-box') !== 'none';
};

/**
 * The presence in its options form, with `enterOnAttach` where the presence sets none. The same content at each render, so that an
 * update compares it as unchanged.
 */
const presenceOf = (
  presence: Triggers['presence'],
  enterOnAttach: boolean | undefined,
): Triggers['presence'] => {
  if (presence === undefined) return undefined;
  const form: PresenceForm = isPresenceForm(presence)
    ? presence
    : { enter: presence };
  return {
    enter: form.enter,
    exit: form.exit,
    restoreFocus: form.restoreFocus,
    flow: form.flow,
    enterOnAttach: form.enterOnAttach ?? enterOnAttach,
  };
};

/** Whether a value of `play()` is a replay of a trigger, rather than a motion. */
const isTriggerReplay = (
  what: MotionSource | TriggerReplay,
): what is TriggerReplay =>
  typeof what === 'object' && what !== null && 'trigger' in what;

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
 * Plays motions on the element it sits on, from `@udixio/motion`: each trigger on its own input, which the core attaches and then updates
 * in place.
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
 * - Put a presence on what enters and leaves: `@if (open()) { <div udxPresence="slide">…</div> }`.
 *   Angular keeps the element until the exit has played, then removes it.
 * - For a node the template keeps in the DOM, bind `[udxMotionPresent]`: the
 *   exit plays when it turns `false`, then `hidden` hides the node, and the
 *   entry plays when it turns `true`, as for an HTML element with `hidden` and
 *   `udxPresence`. Navigation and content (menus, tab panels, accordions) take
 *   it, so that their links and text are in the server HTML; transient UI
 *   (toasts, dialogs, list items) goes in an `@if`.
 * - For a replay from a control, export the directive:
 *   `<button udxChange="dip" [udxChangeWatch]="count()" #m="udxMotion">` and `(click)="m.play({ trigger: 'change' })"`. A motion
 *   (a name, a definition or a spec) is a manual play of the element.
 * - A layout can share an identity with `[udxMotionShared]`: a thumbnail and its
 *   detail that share `'pic-' + id` morph into each other, as in
 *   `<img udxLayout [udxMotionShared]="'pic-' + id">`.
 * - A loop pauses by itself out of view. Its `paused` holds it for the author too, as in
 *   `<span [udxLoop]="{ motion: 'rotate', paused: loading() }">`.
 * - On a Udixio component (`<udx-card udxPresence="fade" [udxMotionPresent]="open()">`),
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
 * - With focus inside, an exit moves it to the presence's `restoreFocus` first, so
 *   the focus is not lost (WCAG 2.4.3); without that target the element stays
 *   focusable until focus leaves it.
 * @limitations
 * - Opened again while its exit plays, an `@if` element is a new element: Angular removes the leaving one, so that exit is cut, not reversed.
 * - Angular destroys the directive when an `@if` removes its element, before the exit starts: the `(udxMotionStart)` and `(udxMotionEnd)` outputs do not relay that exit, and a `(motion-end)` binding in the template goes with the view. Read that exit on the element with `addEventListener`.
 * - Content rendered by the server is marked at rest, so it does not replay its
 *   entry on hydration; `enterOnAttach: false` in a presence skips the entry of other content.
 * - A leave inside a child component's template follows Angular's own rule:
 *   apply the directive on the child host in the parent template.
 * - An element inside the one that an `@if` removes, in the same template, follows Angular's own rule too: from Angular 22 its exit
 *   plays and the removal waits for it, in Angular 21 it goes at once.
 */
@Directive({
  selector:
    '[udxPresence], [udxChange], [udxInView], [udxHover], [udxFocus], [udxPress], [udxScroll], [udxPointer], [udxLoop], [udxLayout], [udxMotionStates], [udxMotionTriggers]',
  standalone: true,
  exportAs: 'udxMotion',
  host: {
    '(animate.leave)': 'leave($event)',
    '(motion-start)': 'onMotionStart($event)',
    '(motion-end)': 'onMotionEnd($event)',
  },
})
export class Motion implements OnInit, AfterViewInit, OnDestroy {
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
  /** The app states that are active: a name, or a list of names. Each change moves the states of `udxMotionStates`, and replays nothing. */
  readonly state = input<unknown>(undefined, { alias: 'udxMotionState' });
  /** The shared identity: a layout motion morphs from the place of another element that held the same key. */
  readonly shared = input<string | undefined>(undefined, {
    alias: 'udxMotionShared',
  });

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
  readonly split: InputSignal<Target['split']> = input<Target['split']>(
    undefined,
    {
      alias: 'udxMotionSplit',
    },
  );
  /** The start of a motion of the element, once per transition: the `motion-start` the core dispatches on it. */
  readonly udxMotionStart = output<MotionStartEvent>();
  /** The end of a motion of the element, once per transition: the `motion-end` the core dispatches on it. */
  readonly udxMotionEnd = output<MotionEndEvent>();

  private readonly host = inject(ElementRef<MotionElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private leaving = false;
  private released = false;
  private attachment?: Attachment;
  private attachedEnterOnAttach?: boolean;
  private renderedOnce = false;

  /**
   * The core binding of a trigger of the element, once it is attached: undefined while the element holds no such trigger, and while the
   * trigger waits for its motion or its entry.
   * @param trigger - The name of the trigger, such as `change`.
   * @returns The binding of the trigger.
   */
  binding<K extends string>(trigger: K): Binding<K> | undefined {
    return this.attachment?.binding(trigger);
  }

  constructor() {
    // The triggers of the element, as its inputs give them: attached the first time one is given, updated at each change after.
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

    // Each change of the presence follows `hidden`, as in HTML (`setPresentByHidden`): the host stays displayed while its exit plays,
    // then `hidden` hides it; the entry removes it. Declared after the attach above, so the attachment it reads is the one just made.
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
            this.presenceAttachment(),
          );
        else
          for (const each of this.presenceAttachment())
            void each.setPresent(present);
      });
    });
  }

  ngOnInit(): void {
    const element = this.host.nativeElement;
    // An absent element is hidden from its first render, the server's included: it stays in the DOM, and plays no exit.
    if (!this.present() && !element.hasAttribute('hidden'))
      element.setAttribute('hidden', '');
  }

  /**
   * Rendered on the server, a present element that gives a box is marked at rest, so that the browser binds its presence settled. It
   * is decided here, not in `ngOnInit`: a host whose box is a host binding (a modal `udx-side-sheet`) has its `data-motion-box` only
   * once the host bindings of its element are applied, which is before this hook.
   */
  ngAfterViewInit(): void {
    const element = this.host.nativeElement;
    if (
      isPlatformServer(this.platformId) &&
      this.present() &&
      this.presence() !== undefined &&
      givesBox(element)
    )
      element.setAttribute('data-motion-phase', 'rest');
  }

  /**
   * Plays a motion of the element now and returns its handle. A motion (a name, a definition or a spec) is a manual play: an element with
   * no attachment is attached first, with no entry, and plays it. `{ trigger }` replays a trigger of the element (such as `change`)
   * through its attachment. A presence is shown or hidden with `[udxMotionPresent]`, so nothing is played without a motion or a trigger.
   * @param what - A motion, or `{ trigger }`; nothing given plays nothing.
   * @param options - The options of a manual play: what happens to its claims when it ends.
   * @returns The handle of the play, or undefined when nothing plays.
   */
  play(
    what?: MotionSource | TriggerReplay,
    options?: ManualPlayOptions,
  ): MotionHandle | undefined {
    if (what === undefined) return undefined;
    // A replay of a trigger is the attachment's own: an element with no attachment has nothing to replay.
    if (isTriggerReplay(what)) return this.attachment?.play(what);
    // The first manual play of an element with no attachment attaches it with no entry: the handle is the attachment's.
    if (this.attachment === undefined && !this.released) {
      this.attachment = attach(this.host.nativeElement, {
        ...this.triggersFor(this.triggersNow(), false),
        present: this.present(),
      });
    }
    return this.attachment?.play(what, options);
  }

  /** The triggers of the element as its inputs give them now: every key, at each call. */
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

  /** The triggers as the attachment takes them: the presence in its options form, with the given `enterOnAttach`. */
  private triggersFor(
    triggers: Attached,
    enterOnAttach: boolean | undefined,
  ): Attached {
    return {
      ...triggers,
      presence: presenceOf(triggers.presence, enterOnAttach),
    };
  }

  /**
   * Whether an element attached now enters: false for content painted before it was attached (a server-rendered element marked at rest),
   * and for a trigger given after the first render; undefined otherwise, which is the default: it enters.
   */
  private enterOnAttachNow(): boolean | undefined {
    const painted =
      this.host.nativeElement.getAttribute('data-motion-phase') === 'rest';
    return this.renderedOnce || painted ? false : undefined;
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
    if (this.attachment === undefined) return;
    // Angular may destroy the directive before or after it calls `leave`. A
    // destroy would cancel a running exit, so the binding is released a
    // macrotask later, after the tick in which Angular calls `leave`.
    setTimeout(() => {
      if (!this.leaving) this.release();
    });
  }

  /**
   * Angular calls this before it removes the element, and the removal waits for `animationComplete()`. The exit of the presence plays
   * first, and each exit is awaited: no exit rejects. An element with no presence is removed at once.
   */
  protected leave(event: AnimationCallbackEvent): void {
    const takers = this.released ? [] : this.presenceAttachment();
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

  /** The attachment as a presence taker, when its triggers hold a presence: an attachment without one has no exit to wait for. */
  private presenceAttachment(): PresenceTaker[] {
    return this.attachment !== undefined && this.presence() !== undefined
      ? [this.attachment]
      : [];
  }

  private release(): void {
    if (this.released) return;
    this.released = true;
    this.attachment?.detach();
    this.attachment = undefined;
  }
}

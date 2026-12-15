// The reservations of the elements: what a component holds on an element it animates itself, its channels, its presence and its layout (spec
// §5.3). A motion that writes a held channel, or that takes a held presence or layout, is refused on that element. This module reads no
// registry and no attachment: the attachments read it, and `animateStyle` names its source after its owner.
import { channelsOfKey, type Channel } from './keyframes.js';

/** What a component reserves on an element: the channels it animates, its presence and its layout. */
export interface ReservedParts {
  /** The channels or shorthands the component animates, as a motion writes them: `scale` is `scaleX` and `scaleY`. */
  readonly channels?: readonly string[];
  /** Whether the component shows and hides the element with a presence of its own. */
  readonly presence?: boolean;
  /** Whether the component animates the layout of the element. */
  readonly layout?: boolean;
}

/** A reservation: the component that holds it, and the release that frees what it holds. */
export interface MotionReservation {
  /** The component, as development names it (`Snackbar`). */
  readonly owner: string;
  /** Frees what this reservation holds; another reservation of the element keeps what it holds. Calling it again does nothing. */
  release(): void;
}

/** What a trigger asks of the element it acts on: the channels its motion writes, the presence, or the layout. */
export type ReservedAsk =
  | { readonly channels: ReadonlySet<Channel> }
  | { readonly presence: true }
  | { readonly layout: true };

/** The reservation that refuses an ask: its owner, and the word it refuses it for. */
export interface Refusal {
  /** The component that holds the reservation. */
  readonly owner: string;
  /** The word the reservation was given for the channel (`scale`, not `scaleX`), or `presence` or `layout`. */
  readonly what: string;
}

/** What one reservation holds, as `inspect` lists it: its owner, its channels as they were given, its presence and its layout. */
export interface ReservedHolds {
  readonly owner: string;
  readonly channels: readonly string[];
  readonly presence: boolean;
  readonly layout: boolean;
}

/** A reservation as an element keeps it. */
interface Held {
  readonly reservation: MotionReservation;
  /** The channel words as they were given. */
  readonly words: readonly string[];
  /** Each channel the words write, with the word that writes it first. */
  readonly channels: ReadonlyMap<Channel, string>;
  readonly presence: boolean;
  readonly layout: boolean;
}

/** The reservations of each element, in the order they were made. */
const heldOn = new WeakMap<Element, readonly Held[]>();
/** The listeners told of each reservation made, by `onReserved`. */
const listeners = new Set<(element: Element) => void>();

/**
 * Reserves what a component animates on an element, for its own animations: a motion that writes a reserved channel, or that takes a
 * reserved presence or layout, is refused on the element, and development names the owner. A manual play is never refused.
 * @param element - The element the component animates: the one a motion bound on the component would move.
 * @param parts - What it reserves: its channels, its presence, its layout.
 * @param owner - The component, as development names it (`Snackbar`).
 * @returns The reservation. Its `release()` frees what it holds, and an attachment made with it (`AttachOptions.reservation`) is the
 * component's own.
 *
 * @example
 * ```ts
 * // A third-party component that fades its own panel in and out, and scales it.
 * const reservation = reserveMotion(panel, { presence: true, channels: ['scale'] }, 'Toast');
 * // … when the component is destroyed:
 * reservation.release();
 * ```
 */
export function reserveMotion(
  element: Element,
  parts: ReservedParts,
  owner: string,
): MotionReservation {
  const words = [...(parts.channels ?? [])];
  const channels = new Map<Channel, string>();
  for (const word of words)
    for (const channel of channelsOfKey(word))
      if (!channels.has(channel)) channels.set(channel, word);
  let held: Held | undefined;
  const reservation: MotionReservation = {
    owner,
    release() {
      if (held === undefined) return;
      dropHeld(element, held);
      held = undefined;
    },
  };
  held = {
    reservation,
    words,
    channels,
    presence: parts.presence === true,
    layout: parts.layout === true,
  };
  heldOn.set(element, [...(heldOn.get(element) ?? []), held]);
  for (const listener of [...listeners]) {
    try {
      listener(element);
    } catch (error) {
      console.error('[@udixio/motion] A reservation listener failed:', error);
    }
  }
  return reservation;
}

/**
 * Frees one reservation of an element, and nothing another reservation of it holds.
 * @param element - The element the reservation is on.
 * @param held - The reservation to free.
 */
function dropHeld(element: Element, held: Held): void {
  const rest = (heldOn.get(element) ?? []).filter((each) => each !== held);
  if (rest.length === 0) heldOn.delete(element);
  else heldOn.set(element, rest);
}

/**
 * The word a reservation refuses an ask for, if it holds what the ask needs: a channel the ask writes, the presence, or the layout.
 * @param held - The reservation.
 * @param ask - What the trigger asks.
 * @returns The word, or undefined when the reservation leaves the ask free.
 */
function refusedWord(held: Held, ask: ReservedAsk): string | undefined {
  if ('presence' in ask) return held.presence ? 'presence' : undefined;
  if ('layout' in ask) return held.layout ? 'layout' : undefined;
  for (const channel of ask.channels) {
    const word = held.channels.get(channel);
    if (word !== undefined) return word;
  }
  return undefined;
}

/**
 * The reservation of an element that refuses an ask, and the word it refuses it for. The reservations of the attachment's owner never refuse
 * it: a component re-created before its old reservation is released holds two of them on one element.
 * @param element - The element the trigger acts on: its box.
 * @param ask - What the trigger asks: the channels its motion writes, the presence, or the layout.
 * @param own - The reservation the asking attachment was made with, if it was made with one: its owner passes every reservation it holds.
 * @returns The owner and the word, or undefined when the ask is free on the element.
 */
export function reservedAgainst(
  element: Element,
  ask: ReservedAsk,
  own?: MotionReservation,
): Refusal | undefined {
  for (const held of heldOn.get(element) ?? []) {
    if (own !== undefined && held.reservation.owner === own.owner) continue;
    const what = refusedWord(held, ask);
    if (what !== undefined) return { owner: held.reservation.owner, what };
  }
  return undefined;
}

/**
 * What the reservations of an element hold, each with its owner, in the order they were made.
 * @param element - The element.
 * @returns The reservations: a copy, which the caller may keep.
 */
export function reservationsOf(element: Element): readonly ReservedHolds[] {
  return (heldOn.get(element) ?? []).map((held) => ({
    owner: held.reservation.owner,
    channels: [...held.words],
    presence: held.presence,
    layout: held.layout,
  }));
}

/**
 * The owner of the first reservation of an element: the name `animateStyle` gives its source.
 * @param element - The element.
 * @returns The owner, or undefined when nothing reserves the element.
 */
export function ownerOf(element: Element): string | undefined {
  return heldOn.get(element)?.[0]?.reservation.owner;
}

/**
 * Tells `listener` each time a reservation is made on an element, once it is in place. The engine uses it to detach the triggers that are
 * bound on the element before the reservation. Engine only: no entry exports it.
 * @param listener - Called with the element that was reserved.
 * @returns The function that stops the listener.
 */
export function onReserved(listener: (element: Element) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

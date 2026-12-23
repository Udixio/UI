// What a trigger asks of the element it acts on, and what a reservation of that element refuses (spec §5.3). An attachment checks a trigger
// before it binds and at each change of its motion, and `playedMotion` checks the motion a CSS variable puts in its place: both ask the
// same questions, here.
import { channelsOf } from './keyframes.js';
import type { MotionReading } from './define-motion.js';
import type { Reserves } from './built-in-triggers.js';
import {
  reservedAgainst,
  type MotionReservation,
  type Refusal,
  type ReservedAsk,
} from './reservations.js';

/**
 * What a trigger asks of its element: the presence or the layout it takes as a whole (a presence asks its presence first), then the
 * channels each of its motions writes. A motion that is not read, or that is `'none'`, asks nothing.
 * @param reserves - The part of the element the trigger takes as a whole, from its facts.
 * @param readings - The motions the trigger plays: its entry and its exit, as they are read.
 * @returns The asks, in the order they are checked.
 */
export function asksOf(
  reserves: Reserves | undefined,
  readings: readonly (MotionReading | 'none' | undefined)[],
): readonly ReservedAsk[] {
  if (reserves === 'layout') return [{ layout: true }];
  const asks: ReservedAsk[] =
    reserves === 'presence' ? [{ presence: true }] : [];
  for (const reading of readings)
    if (reading !== undefined && reading !== 'none')
      asks.push({ channels: channelsOf(reading.frames) });
  return asks;
}

/**
 * The first reservation of the box that refuses one of the asks, and the word it refuses it for.
 * @param box - The element the trigger acts on.
 * @param asks - What the trigger asks, in the order they are checked.
 * @param own - The reservation the attachment was made with, if it was made with one: the reservations of its owner never refuse it, and another owner's do.
 * @returns The refusal, or undefined when every ask is free on the box.
 */
export function refusalOf(
  box: Element,
  asks: readonly ReservedAsk[],
  own: MotionReservation | undefined,
): Refusal | undefined {
  for (const ask of asks) {
    const refusal = reservedAgainst(box, ask, own);
    if (refusal !== undefined) return refusal;
  }
  return undefined;
}

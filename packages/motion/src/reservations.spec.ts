/**
 * What a component reserves on an element (spec §5.3, U6): a channel it animates, its presence, its layout. A reservation is kept per
 * element, and the unit tests use an element as a key: no page is needed.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Channel } from './keyframes.js';
import {
  onReserved,
  ownerOf,
  reservationsOf,
  reserveMotion,
  reservedAgainst,
  type MotionReservation,
} from './reservations.js';

/** An element, as a key of the reservations. */
const elementOf = (): Element => ({}) as Element;

describe('reserveMotion and reservedAgainst (spec §5.3)', () => {
  it('a motion that writes a reserved channel is refused, and the word is the one reserved', () => {
    const element = elementOf();
    reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['scaleX']) }),
    ).toEqual({ owner: 'Snackbar', what: 'scale' });
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['scaleY']) }),
    ).toEqual({ owner: 'Snackbar', what: 'scale' });
  });

  it('a shorthand holds the channels it writes: translate holds x and y', () => {
    const element = elementOf();
    reserveMotion(element, { channels: ['translate'] }, 'Card');
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['y']) }),
    ).toEqual({ owner: 'Card', what: 'translate' });
  });

  it('a motion on a free channel passes', () => {
    const element = elementOf();
    reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['opacity']) }),
    ).toBeUndefined();
  });

  it('the presence and the layout are refused apart from the channels', () => {
    const shown = elementOf();
    reserveMotion(shown, { presence: true }, 'Snackbar');
    expect(reservedAgainst(shown, { presence: true })).toEqual({
      owner: 'Snackbar',
      what: 'presence',
    });
    expect(reservedAgainst(shown, { layout: true })).toBeUndefined();
    expect(
      reservedAgainst(shown, { channels: new Set<Channel>(['opacity']) }),
    ).toBeUndefined();

    const sized = elementOf();
    reserveMotion(sized, { layout: true }, 'Search');
    expect(reservedAgainst(sized, { layout: true })).toEqual({
      owner: 'Search',
      what: 'layout',
    });
    expect(reservedAgainst(sized, { presence: true })).toBeUndefined();

    const scaled = elementOf();
    reserveMotion(scaled, { channels: ['scale'] }, 'Snackbar');
    expect(reservedAgainst(scaled, { presence: true })).toBeUndefined();
    expect(reservedAgainst(scaled, { layout: true })).toBeUndefined();
  });

  it("the holder's own attachment passes", () => {
    const element = elementOf();
    const hold = reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    const ask = { channels: new Set<Channel>(['scaleX']) };
    expect(reservedAgainst(element, ask, hold)).toBeUndefined();
    expect(reservedAgainst(element, ask)).toEqual({
      owner: 'Snackbar',
      what: 'scale',
    });
  });

  it('release frees what the reservation holds, and a second release does nothing', () => {
    const element = elementOf();
    const hold = reserveMotion(
      element,
      { channels: ['scale'], presence: true },
      'Snackbar',
    );
    hold.release();
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['scaleX']) }),
    ).toBeUndefined();
    expect(reservedAgainst(element, { presence: true })).toBeUndefined();
    expect(reservationsOf(element)).toEqual([]);
    expect(() => hold.release()).not.toThrow();
  });

  it('a listener that throws leaves the reservation held, and reserveMotion returns its handle', () => {
    const element = elementOf();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const stop = onReserved(() => {
      throw new Error('a listener that fails');
    });
    let hold: MotionReservation;
    try {
      hold = reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    } finally {
      stop();
    }
    expect(reservationsOf(element)).toHaveLength(1);
    expect(error).toHaveBeenCalledTimes(1);
    hold.release();
    expect(reservationsOf(element)).toEqual([]);
    error.mockRestore();
  });

  it('two reservations of one element by one owner: releasing the first frees nothing the second holds', () => {
    const element = elementOf();
    const first = reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    const second = reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    first.release();
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['scaleX']) }),
    ).toEqual({ owner: 'Snackbar', what: 'scale' });
    expect(reservationsOf(element)).toHaveLength(1);
    second.release();
    expect(
      reservedAgainst(element, { channels: new Set<Channel>(['scaleX']) }),
    ).toBeUndefined();
  });

  it('onReserved tells its listener once per reservation, and not after its stop', () => {
    const element = elementOf();
    const told: Element[] = [];
    const stop = onReserved((reserved) => told.push(reserved));
    reserveMotion(element, { presence: true }, 'Snackbar');
    reserveMotion(element, { layout: true }, 'Snackbar');
    expect(told).toEqual([element, element]);
    stop();
    reserveMotion(element, { channels: ['scale'] }, 'Snackbar');
    expect(told).toHaveLength(2);
  });

  it('reservationsOf lists each reservation with its owner, its channels as given, its presence and its layout', () => {
    const element = elementOf();
    reserveMotion(
      element,
      { channels: ['translate', 'opacity'] },
      'DatePicker',
    );
    reserveMotion(element, { presence: true, layout: true }, 'Tooltip');
    expect(reservationsOf(element)).toEqual([
      {
        owner: 'DatePicker',
        channels: ['translate', 'opacity'],
        presence: false,
        layout: false,
      },
      { owner: 'Tooltip', channels: [], presence: true, layout: true },
    ]);
  });

  it('ownerOf names the first reservation of an element, and the next one once the first is released', () => {
    const element = elementOf();
    expect(ownerOf(element)).toBeUndefined();
    const first = reserveMotion(element, { presence: true }, 'Snackbar');
    reserveMotion(element, { layout: true }, 'Search');
    expect(ownerOf(element)).toBe('Snackbar');
    first.release();
    expect(ownerOf(element)).toBe('Search');
  });
});

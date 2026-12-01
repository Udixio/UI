import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MotionElement } from './contract.js';
import { motion } from './bind.js';
import { contentKeyOf, defineMotion } from './define-motion.js';
import { readMotion } from './engine-entry.js';
import { grow } from './presets.js';

describe('readMotion', () => {
  it('under a new entry, rise gives no stagger: its reading has the keys of a motion and no others', () => {
    const reading = readMotion('rise');
    expect(reading && Object.keys(reading).sort()).toEqual([
      'delay',
      'frames',
      'key',
      'name',
    ]);
  });

  it('parallax gives no range', () => {
    const reading = readMotion('parallax');
    expect(reading && Object.keys(reading).sort()).toEqual([
      'delay',
      'frames',
      'key',
      'name',
    ]);
    expect(reading).not.toHaveProperty('range');
  });

  it('reads the old words of reduced as the new ones', () => {
    expect(
      readMotion({
        verb: 'appear',
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        reduced: 'instant',
      }),
    ).toMatchObject({ reduced: 'end' });
    expect(
      readMotion({
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        reduced: 'static',
      }),
    ).toMatchObject({ reduced: 'none' });
  });

  it('returns undefined for a name that is not defined yet', () => {
    expect(readMotion('not-defined-yet')).toBeUndefined();
  });
});

describe('contentKeyOf', () => {
  it('is equal for equal content, whatever the order of its keys and the form of its keyframes', () => {
    const key = contentKeyOf({ keyframes: { opacity: 0, y: 24 } });
    expect(contentKeyOf({ keyframes: [{ y: 24, opacity: 0 }] })).toBe(key);
    expect(contentKeyOf({ keyframes: { opacity: 0, y: 25 } })).not.toBe(key);
  });
});

describe('motion()', () => {
  it('refuses a spec without a verb, and names the entry that takes it', () => {
    const host = {} as MotionElement;
    expect(() => motion(host, { keyframes: { opacity: 0 } })).toThrow(
      TypeError,
    );
    expect(() => motion(host, grow)).toThrow(
      new TypeError(
        'motion() needs a spec with a verb; attach(element, { presence: … }) takes this one',
      ),
    );
  });
});

describe('readMotion: a reading, or an unread motion', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a reading carries the timingBy, iterations and alternate of a spec without a verb, and none when it sets none', () => {
    expect(
      readMotion({
        keyframes: [{ opacity: 0 }, { opacity: 1, y: 24 }],
        timingBy: { opacity: { duration: 100, easing: 'linear' } },
        iterations: 3,
        alternate: true,
      }),
    ).toMatchObject({
      timingBy: { opacity: { duration: 100, easing: 'linear' } },
      iterations: 3,
      alternate: true,
    });
    expect(readMotion({ keyframes: { opacity: 0 } })).not.toHaveProperty(
      'iterations',
    );
  });

  it('gives an UnreadMotion for a layout motion, which has no keyframes', () => {
    expect(readMotion('reflow')).toEqual({
      name: 'reflow',
      key: expect.any(String),
      frames: null,
      reason: 'no-keyframes',
    });
  });

  it('gives an UnreadMotion, whole, when a keyframe holds only an easing, which is not a property', () => {
    expect(
      readMotion({
        keyframes: [{ opacity: 0 }, { easing: 'easing.standard' }],
        timing: { duration: 'duration.medium4', easing: 'easing.standard' },
      }),
    ).toMatchObject({
      frames: null,
      reason: 'empty-keyframe',
    });
  });

  it('a legacy draw motion is read with its draw, and nothing is reported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reading = readMotion({
      verb: 'appear',
      keyframes: [{ opacity: 0, draw: 1 }, { opacity: 1 }],
    });
    expect(reading && 'frames' in reading ? reading.frames : undefined).toEqual(
      [{ opacity: 0, draw: 1 }, { opacity: 1 }],
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('a disappear spec, named or inline, is unread with the reason disappear', () => {
    defineMotion('verbless-disappear', {
      verb: 'disappear',
      keyframes: [{ opacity: 1 }, { opacity: 0 }],
    });
    expect(readMotion('verbless-disappear')).toEqual({
      name: 'verbless-disappear',
      key: expect.any(String),
      frames: null,
      reason: 'disappear',
    });
    expect(
      readMotion({
        verb: 'disappear',
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
      }),
    ).toMatchObject({ frames: null, reason: 'disappear' });
  });
});

describe('motion() and a motion without a verb', () => {
  it('throws on each call with the same reference, and refuses an inline spec before it validates it', () => {
    const host = {} as MotionElement;
    const ref = defineMotion('verbless-refused-twice', {
      keyframes: { opacity: 0.5 },
    });
    expect(() => motion(host, ref)).toThrow(TypeError);
    expect(() => motion(host, ref)).toThrow(TypeError);
    expect(() => motion(host, { keyframes: {} } as never)).toThrow(
      'motion() needs a spec with a verb',
    );
  });
});

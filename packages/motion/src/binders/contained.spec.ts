import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MotionElement } from '../contract.js';
import type { DriverTrigger, EventTrigger, StateTrigger } from '../trigger.js';
import { containedTrigger, type TriggerSite } from './contained.js';

afterEach(() => {
  vi.restoreAllMocks();
});

/** A site on a fresh element: a report is once per element and trigger, so each test has its own. */
const siteOf = (development = true) => {
  const element = {} as MotionElement;
  const site: TriggerSite = { element, name: 'fragile', development };
  return { element, site };
};

describe('containedTrigger', () => {
  it('lets a watch that throws at its start throw to its binder, and reports nothing itself', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { element, site } = siteOf();
    const cause = new Error('the watch failed at its start');
    const trigger: EventTrigger = {
      contract: 'event',
      watch: () => {
        throw cause;
      },
    };
    expect(() =>
      containedTrigger(trigger, site).watch(
        element,
        () => undefined,
        undefined,
      ),
    ).toThrow(cause);
    expect(error).not.toHaveBeenCalled();
  });

  it('reports a set that the trigger makes later and that throws, once, and lets its listener go on', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { element, site } = siteOf();
    let listener: () => void = () => undefined;
    const trigger: EventTrigger = {
      contract: 'event',
      watch(_element, fire) {
        listener = fire;
        return () => undefined;
      },
    };
    const binderFire = vi.fn(() => {
      throw new Error('the play failed');
    });
    containedTrigger(trigger, site).watch(element, binderFire, undefined);
    expect(() => listener()).not.toThrow();
    expect(() => listener()).not.toThrow();
    expect(binderFire).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('contains a stop that throws, reports it once, and returns to its caller', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { element, site } = siteOf();
    const trigger: EventTrigger = {
      contract: 'event',
      watch: () => () => {
        throw new Error('the stop failed');
      },
    };
    const stop = containedTrigger(trigger, site).watch(
      element,
      () => undefined,
      undefined,
    );
    expect(() => stop()).not.toThrow();
    expect(() => stop()).not.toThrow();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('after a start that failed, a set that a listener it left behind makes reaches no binder', () => {
    const { element, site } = siteOf();
    let leftover: () => void = () => undefined;
    const trigger: EventTrigger = {
      contract: 'event',
      watch(_element, fire) {
        leftover = fire;
        throw new Error('the watch failed at its start');
      },
    };
    const binderFire = vi.fn();
    expect(() =>
      containedTrigger(trigger, site).watch(element, binderFire, undefined),
    ).toThrow('the watch failed at its start');
    leftover();
    expect(binderFire).not.toHaveBeenCalled();
  });

  it('is silent in production: a failing set and a failing stop throw nothing and report nothing', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { element, site } = siteOf(false);
    let listener: () => void = () => undefined;
    const trigger: EventTrigger = {
      contract: 'event',
      watch(_element, fire) {
        listener = fire;
        return () => {
          throw new Error('the stop failed');
        };
      },
    };
    const stop = containedTrigger(trigger, site).watch(
      element,
      () => {
        throw new Error('the play failed');
      },
      undefined,
    );
    expect(() => listener()).not.toThrow();
    expect(() => stop()).not.toThrow();
    expect(error).not.toHaveBeenCalled();
  });

  it('keeps the contract of the trigger, so that a state stays a state', () => {
    const { site } = siteOf();
    const trigger: StateTrigger = {
      contract: 'state',
      watch: () => () => undefined,
    };
    expect(containedTrigger(trigger, site).contract).toBe('state');
  });

  it('keeps the methods the trigger has on its prototype, which the binders call', () => {
    const { element, site } = siteOf();
    class Driven implements DriverTrigger {
      readonly contract = 'driver' as const;
      timeline(_element: MotionElement, _options: unknown): null {
        return null;
      }
      watch(
        _element: MotionElement,
        set: (progress: number) => void,
      ): () => void {
        set(0);
        return () => undefined;
      }
    }
    const driven = containedTrigger(new Driven(), site);
    expect(driven.timeline(element, undefined)).toBeNull();
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defineSequence } from './sequence.js';
import { validateMotionSpec } from './define-motion.js';
import { animejsEase } from './ease.js';
import { validateGestureSpec } from './gesture.js';
import { readMotion } from './read-motion.js';
import { createSpring } from './spring-number.js';
import { routeTimingWithEvaluator } from './timing-routing.js';
import type { Timing } from './tokens.js';
import { validateValueSpec } from './value.js';

const json = JSON.parse(
  readFileSync(new URL('../motion-manifest.json', import.meta.url), 'utf8'),
);

/** One timing of each form of the grammar, as a document writes it. */
const FORMS = {
  spring: json.domains.springs[0],
  curve: {
    duration: json.domains.durations[0],
    easing: json.domains.easings[0],
  },
  free: { stiffness: 100, dampingRatio: 0.5 },
  none: 'none',
} as const;
type Form = keyof typeof FORMS;

let sequences = 0;

/**
 * Whether each API takes a timing, by its own validator or reader: the one the API runs when it is given the timing. A probe that
 * is refused throws, or reports an issue, as the API does.
 */
const PROBES: Record<string, (timing: unknown) => boolean> = {
  motion: (timing) =>
    validateMotionSpec({ keyframes: [{ opacity: 1 }], timing }).length === 0,
  animateStyle: (timing) =>
    readMotion({ keyframes: [{ opacity: 1 }] }, { timing: timing as Timing })
      ?.frames != null,
  morph: (timing) => {
    try {
      return (
        routeTimingWithEvaluator(
          timing as Timing,
          { scheme: 'standard', backend: 'animejs' },
          (candidate) => {
            try {
              animejsEase(candidate.easing);
              return 'supported';
            } catch {
              return 'refused';
            }
          },
        ).status === 'resolved'
      );
    } catch {
      return false;
    }
  },
  sequenceStep: (timing) => {
    try {
      defineSequence(`timing-probe-${++sequences}`, {
        steps: { a: { keyframes: [{ opacity: 1 }], timing: timing as Timing } },
      });
      return true;
    } catch {
      return false;
    }
  },
  createSpring: (timing) => {
    try {
      createSpring(0, {
        timing: timing as NonNullable<
          Parameters<typeof createSpring>[1]['timing']
        >,
        onUpdate() {},
      });
      return true;
    } catch {
      return false;
    }
  },
  gesture: (timing) => {
    try {
      validateGestureSpec({ type: 'drag', timing });
      return true;
    } catch {
      return false;
    }
  },
  value: (timing) => {
    try {
      validateValueSpec({ source: 'pointer', timing });
      return true;
    } catch {
      return false;
    }
  },
};

describe('timing.accepts of the manifest agrees with what each API runs', () => {
  it('has a probe for every API the manifest lists, and no other', () => {
    expect(Object.keys(PROBES).sort()).toEqual(
      Object.keys(json.timing.accepts).sort(),
    );
  });

  for (const api of Object.keys(json.timing.accepts) as string[]) {
    it(`${api} takes exactly the forms the manifest lists for it`, () => {
      const listed: readonly string[] = json.timing.accepts[api];
      for (const form of Object.keys(FORMS) as Form[]) {
        expect({ form, accepted: PROBES[api](FORMS[form]) }).toEqual({
          form,
          accepted: listed.includes(form),
        });
      }
    });
  }
});

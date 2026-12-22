import { describe, expect, it, vi } from 'vitest';
import { defineTokens, resolveCurve } from './tokens.js';
import type { CurveTiming } from './tokens.js';
import { springEasing } from './spring-easing.js';
import { routeTiming, routeTimingWithEvaluator } from './timing-routing.js';

const refs = ['spring.fast.spatial', 'spring.fast.effects', 'spring.default.spatial', 'spring.default.effects', 'spring.slow.spatial', 'spring.slow.effects'] as const;
const states = ['supported', 'refused', 'unknown'] as const;
describe('routeTiming', () => {
  it('selects complete spring pairs for every backend and support combination', () => {
    for (const ref of refs) for (const scheme of ['expressive', 'standard'] as const) for (const backend of ['waapi', 'animejs'] as const) for (const linear of states) for (const fallback of states) {
      const [, speed, role] = ref.split('.') as ['spring', 'fast' | 'default' | 'slow', 'spatial' | 'effects'];
      const token = defineTokens({ scheme }).spring[speed][role];
      const result = routeTiming(ref, { scheme, backend, support: { linear, fallback } });
      if (backend !== 'animejs' && linear === 'supported') expect(result).toEqual({ status: 'resolved', backend, ...token.linear, source: 'linear' });
      else if (backend !== 'animejs' && linear === 'unknown') expect(result).toEqual({ status: 'unknown', backend, source: 'linear' });
      else if (fallback === 'supported') expect(result).toEqual({ status: 'resolved', backend, ...token.fallback, source: 'fallback' });
      else expect(result).toEqual({ status: fallback, backend, source: 'fallback' });
    }
  });
  it('routes every explicit curve only when its exact representation is supported', () => {
    const tokens = defineTokens();
    for (const duration of Object.keys(tokens.duration)) for (const easing of Object.keys(tokens.easing)) for (const backend of ['waapi', 'animejs'] as const) for (const support of states) {
      const timing = { duration: `duration.${duration}`, easing: `easing.${easing}` } as CurveTiming;
      const result = routeTiming(timing, { scheme: 'standard', backend, support: { curve: support } });
      if (support === 'supported') expect(result).toEqual({ status: 'resolved', backend, ...resolveCurve(timing), source: 'curve' });
      else expect(result).toEqual({ status: support, backend, source: 'curve' });
    }
  });
  it('routes a free spring to its linear() easing when linear is supported', () => {
    const spring = { stiffness: 800, dampingRatio: 0.6 };
    const expected = springEasing(spring);
    expect(
      routeTiming(spring, {
        scheme: 'standard',
        backend: 'waapi',
        support: { linear: 'supported' },
      }),
    ).toEqual({
      status: 'resolved',
      backend: 'waapi',
      duration: expected.duration * 1000,
      easing: expected.easing,
      source: 'linear',
    });
  });

  it('returns unknown or refused as support.linear says, and never reads support.fallback', () => {
    const call = routeTiming as unknown as (
      timing: unknown,
      options: unknown,
    ) => unknown;
    const spring = { stiffness: 800, dampingRatio: 0.6 };
    let fallbackReads = 0;
    for (const linear of ['unknown', 'refused'] as const)
      expect(
        call(spring, {
          scheme: 'standard',
          backend: 'waapi',
          support: {
            linear,
            get fallback() {
              fallbackReads++;
              return 'supported';
            },
          },
        }),
      ).toEqual({ status: linear, backend: 'waapi', source: 'linear' });
    expect(fallbackReads).toBe(0);
  });

  it('refuses invalid params', () => {
    expect(
      routeTiming(
        { stiffness: 0, dampingRatio: 0.6 },
        {
          scheme: 'standard',
          backend: 'waapi',
          support: { linear: 'supported' },
        },
      ),
    ).toEqual({ status: 'refused', backend: 'waapi', source: 'linear' });
  });

  it('rejects invalid inputs without evaluating curve getters', () => {
    let read = false;
    const timing = { get duration() { read = true; return 'duration.short1'; }, easing: 'easing.linear' };
    expect(() => routeTiming(timing as CurveTiming, { scheme: 'standard', backend: 'waapi', support: { curve: 'supported' } })).toThrow();
    expect(read).toBe(false);
    const call = routeTiming as unknown as (timing: unknown, options: unknown) => unknown;
    for (const [ref, options] of [
      ['spring.invalid', { scheme: 'standard', backend: 'waapi', support: { linear: 'supported', fallback: 'refused' } }],
      [refs[0], { scheme: 'bad', backend: 'waapi', support: { linear: 'supported', fallback: 'refused' } }],
      [refs[0], { scheme: 'standard', backend: 'bad', support: { linear: 'supported', fallback: 'refused' } }],
      [refs[0], { scheme: 'standard', backend: 'waapi', support: { linear: 'unknown' } }],
      [{ duration: 'duration.bad', easing: 'easing.linear' }, { scheme: 'standard', backend: 'waapi', support: { curve: 'supported' } }],
    ]) expect(() => call(ref, options)).toThrow();
  });
});

it('accepts dynamically selected correlated timing arguments', () => {
  const springArgs = ['spring.fast.spatial', { scheme: 'standard', backend: 'waapi', support: { linear: 'supported', fallback: 'refused' } }] as const;
  const curveArgs = [{ duration: 'duration.short1', easing: 'easing.linear' }, { scheme: 'standard', backend: 'waapi', support: { curve: 'supported' } }] as const;
  for (const args of [springArgs, curveArgs]) expect(routeTiming(...args).status).toBe('resolved');
  // eslint-disable-next-line no-constant-condition -- a type-only block: tsc reads it, it never runs.
  if (false) {
    // @ts-expect-error A spring requires spring support flags.
    routeTiming(springArgs[0], curveArgs[1]);
    // @ts-expect-error A curve requires its own support flag.
    routeTiming(curveArgs[0], springArgs[1]);
  }
});

it('evaluates the exact candidate in priority order for the selected backend', async () => {
  const { routeTimingWithEvaluator } = await import('./timing-routing.js');
  const seen: Array<{ backend: string; easing: string }> = [];
  const result = routeTimingWithEvaluator('spring.fast.spatial', { scheme: 'standard', backend: 'waapi' }, candidate => {
    seen.push(candidate);
    return seen.length === 1 ? 'refused' : 'supported';
  });
  const pair = defineTokens({ scheme: 'standard' }).spring.fast.spatial;
  expect(seen).toEqual([{ backend: 'waapi', easing: pair.linear.easing }, { backend: 'waapi', easing: pair.fallback.easing }]);
  expect(result).toEqual({ status: 'resolved', backend: 'waapi', ...pair.fallback, source: 'fallback' });
});

it('does not evaluate a fallback while the preferred semantic support is unknown', async () => {
  const { routeTimingWithEvaluator } = await import('./timing-routing.js');
  let calls = 0;
  const result = routeTimingWithEvaluator('spring.fast.spatial', { scheme: 'standard', backend: 'waapi' }, () => { calls++; return 'unknown'; });
  expect(result).toEqual({ status: 'unknown', backend: 'waapi', source: 'linear' });
  expect(calls).toBe(1);
});

it('evaluates only the official fallback for animejs and the exact explicit curve', async () => {
  const { routeTimingWithEvaluator } = await import('./timing-routing.js');
  const seen: string[] = [];
  const evaluate = ({ easing }: { easing: string }) => { seen.push(easing); return 'supported' as const; };
  const spring = routeTimingWithEvaluator('spring.fast.spatial', { scheme: 'standard', backend: 'animejs' }, evaluate);
  const curve = routeTimingWithEvaluator({ duration: 'duration.short1', easing: 'easing.linear' }, { scheme: 'standard', backend: 'animejs' }, evaluate);
  expect(spring.status === 'resolved' && spring.source).toBe('fallback');
  expect(seen).toEqual([defineTokens({ scheme: 'standard' }).spring.fast.spatial.fallback.easing, 'linear']);
  expect(curve.status === 'resolved' && curve.easing).toBe('linear');
});

it('rejects invalid timing before evaluating support and rejects invalid evaluator results', async () => {
  const { routeTimingWithEvaluator } = await import('./timing-routing.js');
  let calls = 0;
  expect(() => routeTimingWithEvaluator('spring.invalid' as never, { scheme: 'standard', backend: 'waapi' }, () => { calls++; return 'supported'; })).toThrow();
  expect(calls).toBe(0);
  expect(() => routeTimingWithEvaluator('spring.fast.spatial', { scheme: 'standard', backend: 'waapi' }, () => 'accepted' as never)).toThrow();
});

it('returns the curve evaluated even when the callback mutates the input', async () => {
  const { routeTimingWithEvaluator } = await import('./timing-routing.js');
  const timing: CurveTiming = { duration: 'duration.short1', easing: 'easing.linear' };
  const expected = resolveCurve(timing);
  const result = routeTimingWithEvaluator(timing, { scheme: 'standard', backend: 'waapi' }, candidate => {
    expect(candidate.easing).toBe(expected.easing);
    timing.duration = 'duration.long1';
    timing.easing = 'easing.standard';
    return 'supported';
  });
  expect(result).toEqual({ status: 'resolved', backend: 'waapi', ...expected, source: 'curve' });
});

it('reads each curve input descriptor once despite callback execution', async () => {
  const { routeTimingWithEvaluator } = await import('./timing-routing.js');
  const reads: string[] = [];
  const timing = new Proxy({ duration: 'duration.short1', easing: 'easing.linear' } as CurveTiming, {
    getOwnPropertyDescriptor(target, key) { reads.push(String(key)); return Reflect.getOwnPropertyDescriptor(target, key); },
  });
  routeTimingWithEvaluator(timing, { scheme: 'standard', backend: 'waapi' }, () => 'supported');
  expect(reads).toEqual(['duration', 'easing']);
});

describe('routeTimingWithEvaluator', () => {
  const spring = { stiffness: 800, dampingRatio: 0.6 };
  const waapi = { scheme: 'expressive', backend: 'waapi' } as const;
  it('routes a free spring to the linear() of springEasing, at its settle duration', () => {
    const evaluate = vi.fn(() => 'supported' as const);
    const expected = springEasing(spring);
    expect(routeTimingWithEvaluator(spring, waapi, evaluate)).toEqual({
      status: 'resolved',
      backend: 'waapi',
      duration: expected.duration * 1000,
      easing: expected.easing,
      source: 'linear',
    });
    expect(evaluate).toHaveBeenCalledTimes(1);
    expect(evaluate).toHaveBeenCalledWith({
      backend: 'waapi',
      easing: expected.easing,
    });
  });
  it('has no route when linear() is refused or unknown: a free spring has no fallback curve', () => {
    for (const support of ['refused', 'unknown'] as const) {
      const evaluate = vi.fn(() => support);
      expect(routeTimingWithEvaluator(spring, waapi, evaluate)).toEqual({
        status: support,
        backend: 'waapi',
        source: 'linear',
      });
      expect(evaluate).toHaveBeenCalledTimes(1);
    }
  });
  it('refuses a free spring whose params are invalid, without throwing or asking the evaluator', () => {
    const evaluate = vi.fn(() => 'supported' as const);
    expect(
      routeTimingWithEvaluator(
        { stiffness: 0, dampingRatio: 0.6 },
        waapi,
        evaluate,
      ),
    ).toEqual({ status: 'refused', backend: 'waapi', source: 'linear' });
    expect(evaluate).not.toHaveBeenCalled();
  });
  it('refuses a damping of 0.1 without calling the evaluator', () => {
    const evaluate = vi.fn(() => 'supported' as const);
    expect(
      routeTimingWithEvaluator(
        { stiffness: 800, dampingRatio: 0.1 },
        waapi,
        evaluate,
      ),
    ).toEqual({ status: 'refused', backend: 'waapi', source: 'linear' });
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('throws on an object that is neither a free spring nor a curve: a malformed curve', () => {
    const evaluate = vi.fn(() => 'supported' as const);
    expect(() =>
      routeTimingWithEvaluator(
        { easing: 'easing.linear' } as never,
        waapi,
        evaluate,
      ),
    ).toThrow(new TypeError('Invalid curve timing'));
    expect(() =>
      routeTimingWithEvaluator({} as never, waapi, evaluate),
    ).toThrow(new TypeError('Invalid curve timing'));
    expect(evaluate).not.toHaveBeenCalled();
  });
});

import { isVerbless, kindOf, resolveMotion, type LegacySpec } from './define-motion.js';
import { reportIgnored } from './ignored-report.js';

/** The values each element was warned about, so that a bad `--udx-motion` is reported once per element and value. */
const warned = new WeakMap<Element, Set<string>>();

/** Whether a named definition can replace a bound one: the same kind, and for a view motion the same verb (reveal or scrub). */
function sameFamily(named: Readonly<LegacySpec>, bound: Readonly<LegacySpec>): boolean {
  const kind = kindOf(bound.verb);
  return kindOf(named.verb) === kind && (kind !== 'view' || named.verb === bound.verb);
}

function warn(target: Element, value: string, reason: string): void {
  let values = warned.get(target);
  if (!values) warned.set(target, (values = new Set()));
  if (values.has(value)) return;
  values.add(value);
  console.error(`[@udixio/motion] --udx-motion "${value}" ${reason}: the motion of the element is played instead.`);
}

/**
 * The definition a trigger of `bound` plays on `target`. `--udx-motion` may name a defined motion of the same kind as `bound`
 * (in Tailwind, `md:[--udx-motion:rise]`): that motion replaces the bound one for this play, and the binding's own triggers
 * stay the same. `none` names no motion and is left to the play, which turns the motion off. Another kind, or a name that is
 * not defined, is ignored: in development, a name of another kind is reported once per element and reason, and a name that is not
 * defined once per element and value.
 */
export function playedSpec<S extends Readonly<LegacySpec>>(target: Element, bound: S, development: boolean): S {
  const value = (target.ownerDocument.defaultView ?? window).getComputedStyle(target).getPropertyValue('--udx-motion').trim();
  if (value === '' || value === 'none') return bound;
  const ref = resolveMotion(value);
  if (ref && !isVerbless(ref.spec) && sameFamily(ref.spec, bound)) return ref.spec as S;
  if (development) {
    if (ref)
      reportIgnored(
        target,
        'name-under-other-kind-key',
        `--udx-motion "${value}" names a motion of another kind: the motion of the element is played instead.`,
      );
    else warn(target, value, 'names no defined motion');
  }
  return bound;
}

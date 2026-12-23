import type { MotionElement } from '../contract.js';

/**
 * An element whose WAAPI is stubbed for the probe of a timing: its KeyframeEffect accepts every easing, except those `refuse`
 * names, which it refuses with the TypeError of its realm, as a browser does. `made` lists the easings each effect was built with.
 * The browser API is outside the repository, so the stub replaces no module of the package.
 * @param refuse - Whether a candidate easing is refused; the control `linear` is always accepted.
 * @returns The stubbed element and the list of the easings the effects were built with.
 */
export function waapiTarget(
  refuse: (easing: string) => boolean = () => false,
): {
  target: MotionElement;
  made: string[];
} {
  const made: string[] = [];
  class Effect {
    readonly #easing: string;
    constructor(
      _target: unknown,
      _frames: unknown,
      options: { easing: string },
    ) {
      made.push(options.easing);
      if (options.easing !== 'linear' && refuse(options.easing))
        throw new TypeError('Refused easing');
      this.#easing = options.easing;
    }
    getTiming(): { easing: string } {
      return { easing: this.#easing };
    }
  }
  const document = {
    defaultView: { KeyframeEffect: Effect, TypeError },
    createElement: () => ({}),
  };
  const target = { ownerDocument: document, animate() {} };
  return { target: target as unknown as MotionElement, made };
}

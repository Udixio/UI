import {
  motionManifestBase,
  type ManifestReduced,
  type ManifestVerb,
} from './manifest-contract.js';

/** Internal decision only: consumers must apply the selected rendering themselves. */
export function resolveReducedRender(
  verb: ManifestVerb,
  override?: ManifestReduced,
): { render: ManifestReduced; scalesWithMotion: boolean } {
  if (
    typeof verb !== 'string' ||
    !(motionManifestBase.domains.verbs as readonly string[]).includes(verb)
  ) {
    throw new TypeError('Invalid motion verb');
  }
  // An override is a render the verb takes (`spec.reducedValues`); a verb that takes none renders its default.
  const takes: readonly string[] =
    (motionManifestBase.spec.reducedValues as Record<string, readonly string[] | undefined>)[verb] ?? [];
  if (
    override !== undefined &&
    (typeof override !== 'string' || !takes.includes(override))
  ) {
    throw new TypeError('Invalid reduced render');
  }
  const render = override ?? motionManifestBase.defaults[verb].reduced;
  return {
    render,
    scalesWithMotion: render !== 'fade',
  };
}

import { buildRegistry, type BuildRegistryOptions } from './build';

/** A Vite plugin that writes the package's templates once its build is written. */
export function udixioRegistry(options: BuildRegistryOptions) {
  let built = false;
  return {
    name: 'udixio-registry',
    apply: 'build' as const,
    closeBundle() {
      // A library build with a worker closes several bundles: the registry is written once.
      if (built) return;
      built = true;
      buildRegistry(options);
    },
  };
}

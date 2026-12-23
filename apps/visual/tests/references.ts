import type { Framework } from './frameworks';
import { knownDifferences } from './known-differences';

/** Whether the framework has its own images of this example, because it does not look like React's yet. */
export const differsFromReact = (framework: Framework, scene: string) =>
  knownDifferences[framework]?.[scene] !== undefined;

/** The path of a reference image, in `references/`: the frameworks share it unless one is known to differ. */
export const referenceOf = (
  framework: Framework,
  scene: string,
  image: string,
): string[] => [
  scene,
  differsFromReact(framework, scene)
    ? `${image}.${framework}.png`
    : `${image}.png`,
];

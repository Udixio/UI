/** The modules of one framework's examples, by path, loaded on demand (`import.meta.glob`). */
export type SceneModules = Record<string, () => Promise<unknown>>;

/** Mounts the example `scene` in `container`, and resolves once it is in the page. */
export type MountScene = (
  scene: string,
  container: HTMLElement,
) => Promise<void>;

/** Loads the example `scene`: the component its module exports, whatever the name of the export. */
export async function loadScene(
  modules: SceneModules,
  scene: string,
): Promise<unknown> {
  const path = Object.keys(modules).find((candidate) =>
    candidate.includes(`/${scene}.`),
  );
  if (!path) throw new Error(`No example is named "${scene}"`);
  const component = Object.values(
    (await modules[path]()) as Record<string, unknown>,
  ).find((value) => typeof value === 'function');
  if (!component) throw new Error(`${path} exports no component`);
  return component;
}

import { flushSync, mount as mountComponent, type Component } from 'svelte';
import { loadScene, type MountScene } from '../scene';

const modules = import.meta.glob([
  '../../../doc/src/examples/svelte/*.svelte',
  '!../../../doc/src/examples/svelte/motion-*',
]);

export const mount: MountScene = async (scene, container) => {
  const component = (await loadScene(modules, scene)) as Component;
  mountComponent(component, { target: container });
  flushSync();
};

import type { Type } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { loadScene, type MountScene } from '../scene';

const modules = import.meta.glob([
  '../../../doc/src/examples/angular/*.ts',
  '!../../../doc/src/examples/angular/motion-*',
]);

export const mount: MountScene = async (scene, container) => {
  const component = (await loadScene(modules, scene)) as Type<unknown>;
  const application = await createApplication();
  const host = container.appendChild(document.createElement('div'));
  // Angular renders an example inside its host element, where React and Svelte have none: out of the layout, the root of
  // the example is a child of the container in the three.
  host.className = 'contents';
  application.bootstrap(component, host);
  await application.whenStable();
};

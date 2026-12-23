import { createElement, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { loadScene, type MountScene } from '../scene';

const modules = import.meta.glob([
  '../../../doc/src/examples/react/*.tsx',
  '!../../../doc/src/examples/react/motion-*',
]);

export const mount: MountScene = async (scene, container) => {
  const component = (await loadScene(modules, scene)) as ComponentType;
  flushSync(() => createRoot(container).render(createElement(component)));
};

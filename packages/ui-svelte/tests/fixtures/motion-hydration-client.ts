import '@udixio/motion/presets';
import { flushSync, hydrate, mount, unmount } from 'svelte';
import Fixture from './motion-hydration.svelte';

const hydrated = hydrate(Fixture, { target: document.getElementById('root')! });
flushSync();
// The same component on a page with no server markup: its elements are created by the client.
const mounted = mount(Fixture, { target: document.getElementById('client')! });
flushSync();
// The same component in a subtree that is not in the document yet: its attachments run before it is connected.
const detached = document.createElement('div');
const mountedDetached = mount(Fixture, { target: detached });
flushSync();
(window as any).detachedServer = detached.querySelector(
  '[data-testid="server"]',
);
// What the detached element shows before it is connected, and the motion events it dispatches: the case reads them when it fails.
const detachedServer: HTMLElement = (window as any).detachedServer;
(window as any).detachedTrace = [
  `mounted: ${detachedServer.getAnimations().length} animation(s), phase ${detachedServer.getAttribute('data-motion-phase')}`,
];
for (const type of ['motion-start', 'motion-end'])
  detachedServer.addEventListener(type, (event) =>
    (window as any).detachedTrace.push(
      `${type} ${(event as CustomEvent).detail?.result ?? ''} at ${Math.round(performance.now())} ms, connected ${detachedServer.isConnected}`,
    ),
  );
(window as any).connectDetached = () => {
  (window as any).detachedTrace.push(
    `connected at ${Math.round(performance.now())} ms: ${detachedServer.getAnimations().length} animation(s), phase ${detachedServer.getAttribute('data-motion-phase')}`,
  );
  document.body.append(detached);
};
(window as any).dispose = () => {
  unmount(hydrated);
  unmount(mounted);
  unmount(mountedDetached);
};
(window as any).hydrated = true;

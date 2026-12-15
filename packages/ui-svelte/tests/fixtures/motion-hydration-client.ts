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
(window as any).connectDetached = () => document.body.append(detached);
(window as any).dispose = () => {
  unmount(hydrated);
  unmount(mounted);
  unmount(mountedDetached);
};
(window as any).hydrated = true;

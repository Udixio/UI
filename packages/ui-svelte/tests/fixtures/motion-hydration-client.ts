import '@udixio/motion/presets';
import { flushSync, hydrate, mount, unmount } from 'svelte';
import Fixture from './motion-hydration.svelte';

const hydrated = hydrate(Fixture, { target: document.getElementById('root')! });
flushSync();
// The same component on a page with no server markup: its elements are created by the client.
const mounted = mount(Fixture, { target: document.getElementById('client')! });
flushSync();
(window as any).dispose = () => {
  unmount(hydrated);
  unmount(mounted);
};
(window as any).hydrated = true;

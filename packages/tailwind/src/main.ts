import plugin from 'tailwindcss/plugin';
import { stateGroup } from './plugins-tailwind/state-group';
import { motionName } from './plugins-tailwind/motion-name';
import { motionPolicy } from './plugins-tailwind/motion-policy';

/**
 * The Tailwind plugin behind `@plugin "@udixio/tailwind"`: the `state-group` and
 * `motion-name` utilities, and the `motion-reduce` and `motion-safe` variants
 * that follow the page's motion policy.
 */
export const main = plugin((api) => {
  stateGroup.handler(api);
  motionName.handler(api);
  motionPolicy.handler(api);
});

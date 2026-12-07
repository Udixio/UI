// The page of S5 (spec §7.6, group T). The tree-shake test bundles this file with each bundler, serves the bundle, and loads it in a
// browser. The steps run in the order that the test reads: T1 and T3 of the attach suite, then RF2, then RF3 (a preset is defined once its
// entry is imported), then the mark that orders the requests for the axis-split chunk, which is asked for once the clock has moved past
// the mark. The results go to window.result, window.done is set at the end, and a thrown error goes to window.failure.
// window.axisSplitModule lets the test wait for the entry.
import {
  attach,
  axisSplitModule,
  defineMotion,
  getBinding,
  resolveMotion,
} from '@udixio/motion';
import { fade } from '@udixio/motion/presets';

const element = () => {
  const el = document.createElement('div');
  document.body.append(el);
  return el;
};
const bound = (attachment, name) => attachment.binding(name) !== undefined;

/**
 * Resolves once `performance.now()` reads later than `time`. A clock that moves in steps (Firefox: 1 ms) reads the time of a mark for a
 * while after it, so a request made in that step would start at the time of the mark, and the test would count it as before the mark.
 * @param {number} time
 * @returns {Promise<void>}
 */
const clockPast = (time) =>
  new Promise((resolve) => {
    const check = () => {
      if (performance.now() > time) resolve();
      else setTimeout(check, 0);
    };
    check();
  });

const fail = (error) => {
  window.failure = String(error?.message ?? error);
};

try {
  // T1: the four bindings of one attach are defined in the statement after it.
  const t1Attachment = attach(element(), {
    presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] },
    change: { motion: { keyframes: { scale: 1.1 } }, watch: 0 },
    inView: { keyframes: { opacity: 1 } },
    layout: true,
  });
  const t1 = ['presence', 'change', 'in-view', 'layout'].filter((name) =>
    bound(t1Attachment, name),
  );

  // T3: a change that names a motion defined later binds in the statement after its definition.
  const t3Attachment = attach(element(), {
    change: { motion: 'page-late', watch: 0 },
  });
  const t3Before = bound(t3Attachment, 'change');
  defineMotion('page-late', { keyframes: { scale: 1.1 } });
  const t3 = { before: t3Before, after: bound(t3Attachment, 'change') };

  // RF2: hover and loop bind once their lazy entries are loaded.
  const hoverEl = element();
  const loopEl = element();
  attach(hoverEl, { hover: { keyframes: { scale: 1.1 } } });
  attach(loopEl, {
    loop: {
      motion: { keyframes: [{ rotate: 0 }, { rotate: 360 }] },
      paused: false,
    },
  });
  window.hoverEl = hoverEl;
  window.loopEl = loopEl;
  window.getBinding = getBinding;
  window.axisSplitModule = axisSplitModule;

  // RF3: the presets are defined by their entry, which the page imports before it runs.
  const presetDefined = resolveMotion(fade.name) !== undefined;

  // The mark that orders the requests: the axis-split chunk is asked for after it. The page defines its motion once the clock reads
  // later than the mark, so that the request starts after the mark in every engine.
  window.beforeAxis = true;
  const mark = performance.mark('beforeAxis');
  clockPast(mark.startTime)
    .then(() => {
      defineMotion('page-axes', {
        keyframes: { x: 10, y: 10 },
        timingBy: { x: 'spring.fast.spatial' },
      });
      window.result = { t1, t3, presetDefined };
      window.done = true;
    })
    .catch(fail);
} catch (error) {
  fail(error);
}

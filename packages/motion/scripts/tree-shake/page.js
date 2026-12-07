// The page of S5 (spec §7.6, group T). The tree-shake test bundles this file with each bundler, serves the bundle, and loads it in a
// browser. The steps run in the order that the test reads: T1, T3 and T5 of the attach suite, then RF2, then the mark that orders the
// requests for the axis-split chunk. The results go to window.result, window.done is set at the end, and a thrown error goes to
// window.failure.
import {
  attach,
  defineMotion,
  getBinding,
  onMotionDefined,
} from '@udixio/motion';

const element = () => {
  const el = document.createElement('div');
  document.body.append(el);
  return el;
};
const bound = (attachment, name) => attachment.binding(name) !== undefined;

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

  // T5: a listener of onMotionDefined is told after the change that waits for the motion is bound.
  let t5Attachment;
  const t5Seen = [];
  const stopListening = onMotionDefined((ref) => {
    if (ref.name === 'page-later')
      t5Seen.push(t5Attachment !== undefined && bound(t5Attachment, 'change'));
  });
  t5Attachment = attach(element(), {
    change: { motion: 'page-later', watch: 0 },
  });
  defineMotion('page-later', { keyframes: { scale: 1.1 } });
  stopListening();
  const t5 = t5Seen.length === 1 && t5Seen[0] === true;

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

  // The mark that orders the requests: the axis-split chunk is asked for after it.
  window.beforeAxis = true;
  performance.mark('beforeAxis');
  defineMotion('page-axes', {
    keyframes: { x: 10, y: 10 },
    timingBy: { x: 'spring.fast.spatial' },
  });

  window.result = { t1, t3, t5 };
  window.done = true;
} catch (error) {
  window.failure = String(error?.message ?? error);
}

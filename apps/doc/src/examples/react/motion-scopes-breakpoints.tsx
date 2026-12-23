import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-react';

// Any defined motion can take the place of a trigger's own, whatever it does.
defineMotion('fade-on-view', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

export function MotionScopesBreakpointsReact() {
  return (
    <section className="flex flex-col gap-3">
      {/* Each card plays when it enters the view; from md up, the second fades instead of rising. */}
      <Motion as="article" inView="rise">
        Plain
      </Motion>
      <Motion
        as="article"
        inView="rise"
        className="md:motion-in-view-[fade-on-view]"
      >
        Fades from md
      </Motion>
      <Motion as="article" inView="rise" className="motion-in-view-none">
        Off
      </Motion>
    </section>
  );
}

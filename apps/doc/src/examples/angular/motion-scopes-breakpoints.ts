import { Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';

// Any defined motion can take the place of a trigger's own, whatever it does.
defineMotion('fade-on-view', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

@Component({
  selector: 'docs-motion-scopes-breakpoints-angular',
  standalone: true,
  imports: [Motion],
  template: `
    <section class="flex flex-col gap-3">
      <article udxInView="rise">Plain</article>
      <article udxInView="rise" class="md:motion-in-view-[fade-on-view]">
        Fades from md
      </article>
      <article udxInView="rise" class="motion-in-view-none">Off</article>
    </section>
  `,
})
export class MotionScopesBreakpointsAngular {}

import { Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// A wiggle that ends where it starts.
defineMotion('wiggle', {
  keyframes: [{ rotate: 0 }, { rotate: -4 }, { rotate: 4 }, { rotate: 0 }],
  timing: {
    duration: 'duration.short4',
    easing: 'easing.standard',
  },
});

@Component({
  selector: 'docs-motion-hold-false-angular',
  imports: [Motion],
  template: `
    <!-- hold false plays the wiggle once per hover. -->
    <article
      tabindex="0"
      [udxHover]="{ motion: 'wiggle', hold: false }"
      class="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
    >
      Hover me
    </article>
  `,
})
export class MotionHoldFalseAngular {}

import { Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// The motion is defined by its keyframes; the hover trigger plays it.
defineMotion('lift', { keyframes: { scale: 1.04 } });

@Component({
  selector: 'docs-motion-hover-press-angular',
  imports: [Motion],
  template: `
    <article
      tabindex="0"
      udxHover="lift"
      udxPress="dip"
      class="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
    >
      Hover me
    </article>
  `,
})
export class MotionHoverPressAngular {}

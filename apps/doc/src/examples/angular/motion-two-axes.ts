import { Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// The entry moves on x, the hover on y: both are translate, and each axis runs on its own.
defineMotion('enter-x', { keyframes: [{ x: -48 }, { x: 0 }] });
defineMotion('lift-y', { keyframes: { y: -6 } });

@Component({
  selector: 'docs-motion-two-axes-angular',
  imports: [Button, Motion],
  template: `
    <div class="flex flex-col items-center gap-6">
      <udx-button
        size="small"
        [label]="shown ? 'Hide the card' : 'Show the card'"
        (click)="shown = !shown"
      />
      <!-- The card enters on x; hovering it lifts it on y. -->
      @if (shown) {
        <article
          udxPresence="enter-x"
          udxHover="lift-y"
          tabindex="0"
          class="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
        >
          Two axes
        </article>
      }
    </div>
  `,
})
export class MotionTwoAxesAngular {
  protected shown = false;
}

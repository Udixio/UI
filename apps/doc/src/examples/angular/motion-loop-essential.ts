import { ChangeDetectionStrategy, Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';

// The bar is the progress itself: its loop is essential, and a paused bar would look finished.
defineMotion('run-bar', {
  keyframes: [{ x: -80 }, { x: 288 }],
  timing: { duration: 1200, easing: 'easing.linear' },
});

const REASON =
  'The bar shows that work is running; a paused bar would look finished.';

@Component({
  selector: 'docs-motion-loop-essential-angular',
  standalone: true,
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- The track is w-72 (288 px): the bar starts and ends outside it, so the restart is not seen. -->
    <div
      class="h-2 w-72 overflow-hidden rounded-full bg-surface-container-high"
    >
      <span
        [udxLoop]="{ motion: 'run-bar', essential: reason }"
        class="block h-2 w-20 rounded-full bg-primary"
      ></span>
    </div>
  `,
})
export class MotionLoopEssentialAngular {
  protected readonly reason = REASON;
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-motion-loop-paused-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-6">
      <!-- The spinner turns on the preset spin, and the button holds it: paused states how the loop is held. -->
      <span
        [udxLoop]="{ motion: 'spin', paused: paused() }"
        class="block h-10 w-10 rounded-full border-4 border-primary border-t-transparent"
      ></span>
      <udx-button
        size="small"
        [label]="paused() ? 'Play' : 'Pause'"
        (click)="paused.update((value) => !value)"
      />
    </div>
  `,
})
export class MotionLoopPausedAngular {
  // The loop holds while this is true.
  protected readonly paused = signal(false);
}

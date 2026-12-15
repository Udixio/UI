import { ChangeDetectionStrategy, Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// A short nudge: it ends where it starts, so the sentence comes back to rest.
defineMotion('nudge', {
  keyframes: [{ x: 0 }, { x: -4 }, { x: 4 }, { x: 0 }],
  timing: { duration: 300, easing: 'easing.linear' },
});

@Component({
  selector: 'docs-motion-change-replay-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-4">
      <!-- The value never changes: the button replays the motion of the change, and the value stays. -->
      <p
        #nudge="udxMotion"
        udxChange="nudge"
        [udxChangeWatch]="'ready'"
        class="text-body-large text-on-surface"
      >
        Ready to send
      </p>
      <udx-button
        size="small"
        label="Replay"
        (click)="nudge.play({ trigger: 'change' })"
      />
    </div>
  `,
})
export class MotionChangeReplayAngular {}

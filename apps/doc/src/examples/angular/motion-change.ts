import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// A refusal shakes the sentence once, and the shake ends where it starts.
defineMotion('refuse', {
  keyframes: [{ x: 0 }, { x: -6 }, { x: 6 }, { x: -6 }, { x: 6 }, { x: 0 }],
  timing: { duration: 400, easing: 'easing.linear' },
});

@Component({
  selector: 'docs-motion-change-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-4">
      <!-- Each new count plays the shake; the first count plays nothing. -->
      <p
        udxChange="refuse"
        [udxChangeWatch]="refusals()"
        class="text-body-large text-on-surface"
      >
        Refused {{ refusals() }} {{ refusals() === 1 ? 'time' : 'times' }}
      </p>
      <udx-button
        size="small"
        label="Refuse"
        (click)="refusals.update((count) => count + 1)"
      />
    </div>
  `,
})
export class MotionChangeAngular {
  protected readonly refusals = signal(0);
}

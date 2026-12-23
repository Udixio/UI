import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// The keys of timingBy take their own timing; the others take timing.
defineMotion('card-enter', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: 'spring.default.spatial',
  timingBy: {
    opacity: { duration: 'duration.medium2', easing: 'easing.standard' },
  },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

@Component({
  selector: 'docs-motion-complete-timing-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-6">
      <udx-button
        size="small"
        [label]="shown() ? 'Hide the card' : 'Show the card'"
        (click)="shown.set(!shown())"
      />
      <!-- Presence keeps the card until its exit has played. -->
      @if (shown()) {
        <div udxPresence="card-enter" [class]="card">Card</div>
      }
    </div>
  `,
})
export class MotionCompleteTimingAngular {
  protected readonly shown = signal(false);
  protected readonly card = CARD;
}

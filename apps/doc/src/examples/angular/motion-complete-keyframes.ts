import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// Each keyframe's easing applies to the interval that follows it.
defineMotion('settle', {
  keyframes: [
    { opacity: 0, y: 32, easing: 'easing.standardAccelerate' },
    { opacity: 1, y: -8, offset: 0.7, easing: 'easing.standardDecelerate' },
    { opacity: 1, y: 0, offset: 1 },
  ],
  timing: { duration: 'duration.long2', easing: 'easing.standard' },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

@Component({
  selector: 'docs-motion-complete-keyframes-angular',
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
      <!-- The card overshoots at 70 %, then settles at 100 %. -->
      @if (shown()) {
        <div udxPresence="settle" [class]="card">Card</div>
      }
    </div>
  `,
})
export class MotionCompleteKeyframesAngular {
  protected readonly shown = signal(false);
  protected readonly card = CARD;
}

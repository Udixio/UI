import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// A free spring: its stiffness and damping ratio, in place of a token.
defineMotion('spring-in', {
  keyframes: [
    { scale: 0.6, opacity: 0 },
    { scale: 1, opacity: 1 },
  ],
  timing: { stiffness: 260, dampingRatio: 0.7 },
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

@Component({
  selector: 'docs-motion-spring-own-angular',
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
      @if (shown()) {
        <div udxPresence="spring-in" [class]="card">Card</div>
      }
    </div>
  `,
})
export class MotionSpringOwnAngular {
  protected readonly shown = signal(false);
  protected readonly card = CARD;
}

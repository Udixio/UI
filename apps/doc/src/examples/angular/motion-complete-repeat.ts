import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
} from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { animateStyle } from '@udixio/motion/animate';
import { Button } from '@udixio/ui-angular';

// Three passes, back and forth: the play ends on its last keyframe.
defineMotion('pulse', {
  keyframes: [{ scale: 1 }, { scale: 1.08 }],
  timing: { duration: 'duration.short4', easing: 'easing.standard' },
  iterations: 3,
  alternate: true,
});

const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

@Component({
  selector: 'docs-motion-complete-repeat-angular',
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-6">
      <udx-button size="small" label="Pulse" (click)="pulse()" />
      <div #card [class]="cardClass">Card</div>
    </div>
  `,
})
export class MotionCompleteRepeatAngular {
  @ViewChild('card', { static: true })
  private readonly card!: ElementRef<HTMLDivElement>;

  protected readonly cardClass = CARD;

  protected pulse(): void {
    // atEnd 'release' gives the card back to its stylesheet at the end.
    animateStyle(this.card.nativeElement, 'pulse', { atEnd: 'release' });
  }
}

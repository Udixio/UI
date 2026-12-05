import { ChangeDetectionStrategy, Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';

// The card turns as the pointer moves across it: its place along x plays the keyframes.
defineMotion('sway', {
  keyframes: [{ rotate: -8 }, { rotate: 8 }],
});

@Component({
  selector: 'docs-motion-pointer-angular',
  standalone: true,
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      [udxPointer]="{ motion: 'sway', axis: 'x' }"
      class="grid h-24 w-64 place-items-center rounded-2xl bg-tertiary-container text-label-large text-on-tertiary-container"
    >
      Move the pointer across
    </div>
  `,
})
export class MotionPointerAngular {}

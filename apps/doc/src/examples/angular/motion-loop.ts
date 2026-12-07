import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';

// Each beat's cycle, in milliseconds.
const beats = [
  { name: 'beat-low', duration: 800 },
  { name: 'beat-mid', duration: 1100 },
  { name: 'beat-high', duration: 1400 },
];

// One definition, three beats. A loop restarts
// from its first keyframe: the last returns to it.
for (const { name, duration } of beats) {
  defineMotion(name, {
    verb: 'loop',
    keyframes: [
      { scaleY: 0.3 },
      { scaleY: 1 },
      { scaleY: 0.3 },
    ],
    timing: { duration, easing: 'easing.standard' },
  });
}

@Component({
  selector: 'docs-motion-loop-angular',
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-16 items-end gap-2">
      @for (beat of beats; track beat.name) {
        <span
          [udxLoop]="beat.name"
          class="block h-full w-3 origin-bottom
            rounded-full bg-primary"
        ></span>
      }
    </div>
  `,
})
export class MotionLoopAngular {
  protected readonly beats = beats;
}

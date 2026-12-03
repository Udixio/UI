import { ChangeDetectionStrategy, Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// A state: held while the focus lasts.
defineMotion('lift', { keyframes: { scale: 1.04 } });

@Component({
  selector: 'docs-motion-focus-angular',
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="group"
      aria-label="Actions"
      [udxFocus]="{ motion: 'lift', within: true }"
      class="flex items-center gap-3
        rounded-2xl bg-primary-container p-4"
    >
      <udx-button size="small" label="Previous" />
      <udx-button size="small" label="Next" />
    </div>
  `,
})
export class MotionFocusAngular {}

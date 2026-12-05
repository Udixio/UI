import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-motion-svg-trace-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-6">
      <udx-button
        size="small"
        [label]="shown() ? 'Hide the route' : 'Draw the route'"
        (click)="shown.set(!shown())"
      />
      <!-- trace draws the stroke from nothing to all of it, on its entry. -->
      <svg
        viewBox="0 0 160 96"
        class="h-24 w-40 text-primary"
        aria-hidden="true"
      >
        @if (shown()) {
          <path
            udxPresence="trace"
            d="M8 80 C 40 8, 120 8, 152 80"
            fill="none"
            stroke="currentColor"
            stroke-width="4"
            stroke-linecap="round"
          />
        }
      </svg>
    </div>
  `,
})
export class MotionSvgTraceAngular {
  protected readonly shown = signal(false);
}

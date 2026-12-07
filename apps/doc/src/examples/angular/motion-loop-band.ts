import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

const logos = ['Atlas', 'Northwind', 'Kelp', 'Orbit', 'Mistral', 'Fjord'];

// No verb here: x is a percentage, and a verb takes numbers. One cycle lasts 20 s, on a linear curve.
defineMotion('logo-band', {
  keyframes: [{ x: '0%' }, { x: '-50%' }],
  timing: { duration: 20000, easing: 'easing.linear' },
});

@Component({
  selector: 'docs-motion-loop-band-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex w-full flex-col items-start gap-6">
      <div
        class="w-full overflow-hidden rounded-2xl bg-surface-container-low py-4"
      >
        <!-- The track is as wide as its two strips: -50% of it is one strip. -->
        <div
          [udxLoop]="{ motion: 'logo-band', paused: paused() }"
          class="flex w-max"
        >
          @for (copy of copies; track copy) {
            <!-- The copy is decoration: hidden, and out of the focus order. -->
            <div
              [attr.aria-hidden]="copy ? 'true' : null"
              [attr.inert]="copy ? '' : null"
              class="flex shrink-0 items-center gap-12 pr-12"
            >
              @for (logo of logos; track logo) {
                <span
                  class="whitespace-nowrap text-title-medium text-on-surface"
                  >{{ logo }}</span
                >
              }
            </div>
          }
        </div>
      </div>
      <udx-button
        size="small"
        [label]="paused() ? 'Play' : 'Pause'"
        (click)="paused.update((value) => !value)"
      />
    </div>
  `,
})
export class MotionLoopBandAngular {
  protected readonly logos = logos;
  protected readonly copies = [false, true];
  // The loop holds while this is true.
  protected readonly paused = signal(false);
}

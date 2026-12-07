import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

const logos = [
  'Atlas',
  'Northwind',
  'Kelp',
  'Orbit',
  'Mistral',
  'Fjord',
  'Lumen',
  'Harbor',
  'Quill',
  'Sable',
];

// A loop verb: x is a percentage, which a verb takes as a length. One cycle lasts 20 s, on a linear curve.
defineMotion('logo-band', {
  verb: 'loop',
  keyframes: [{ x: '0%' }, { x: '-50%' }],
  timing: { duration: 20000, easing: 'easing.linear' },
  pause: 'control',
});

@Component({
  selector: 'docs-motion-loop-band-angular',
  // The host is a flex item of the preview: without a width it shrinks to the track, so the band is as wide as its track.
  host: { class: 'block w-full' },
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="group/loop flex w-full flex-col items-start gap-6">
      <div
        class="w-full overflow-hidden rounded-2xl bg-surface-container-low py-4"
      >
        <!-- The track is as wide as its two strips: -50% of it is one strip. -->
        <div
          udxMotion="logo-band"
          [udxMotionPaused]="paused()"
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
      <!--
        Faint at rest: it shows on hover of the band,
        on keyboard focus, and on a device without
        hover. Under reduced motion the band holds,
        so its button is hidden there, out of the
        focus order.
      -->
      <udx-button
        class="opacity-0 transition-opacity
          duration-[var(--udx-motion-duration-short3)]
          ease-[var(--udx-motion-easing-standard)]
          group-hover/loop:opacity-100
          group-has-[:focus-visible]/loop:opacity-100
          [@media(hover:none)]:opacity-100
          motion-reduce:hidden"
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

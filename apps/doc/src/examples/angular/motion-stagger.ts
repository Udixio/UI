import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

const TITLES = ['Intro', 'Morning', 'Harbour', 'Afterglow', 'Halfway'];

@Component({
  selector: 'docs-motion-stagger-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex w-full max-w-80 flex-col items-start gap-4">
      <div class="flex gap-2">
        <udx-button size="small" label="Show all" (click)="setShown(true)" />
        <udx-button
          size="small"
          variant="outlined"
          label="Hide all"
          (click)="setShown(false)"
        />
      </div>
      <ul data-motion-scope class="flex w-full flex-col gap-2">
        <!-- The items are present together: udxMotionStagger="normal" cascades them in visual order, in and out. -->
        @for (title of titles; track title) {
          <li
            data-item
            udxPresence="rise"
            udxMotionStagger="normal"
            [udxMotionPresent]="shown()"
            class="rounded-2xl bg-surface-container-high px-4 py-3 text-body-large text-on-surface"
          >
            {{ title }}
          </li>
        }
      </ul>
    </div>
  `,
})
export class MotionStaggerAngular {
  protected readonly titles = TITLES;
  protected readonly shown = signal(false);

  protected setShown(next: boolean): void {
    this.shown.set(next);
  }
}

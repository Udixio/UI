import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-motion-loop-paused-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button aria-label="Save" (click)="save()">
      <!-- The loop holds while no save runs. -->
      <span
        [udxLoop]="spin()"
        class="mr-2 inline-block h-4 w-4
          rounded-full border-2 border-current
          border-t-transparent align-middle"
      ></span>
      Save
    </udx-button>
  `,
})
export class MotionLoopPausedAngular {
  protected readonly loading = signal(false);

  // The spinner turns while a save runs.
  protected readonly spin = computed(() => ({
    motion: 'spin',
    paused: !this.loading(),
  }));

  // The save runs for two seconds: the spinner
  // turns while it does, then holds still.
  protected save(): void {
    this.loading.set(true);
    setTimeout(() => this.loading.set(false), 2000);
  }
}

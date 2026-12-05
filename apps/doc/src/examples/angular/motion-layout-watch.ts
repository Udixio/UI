import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-motion-layout-watch-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      data-motion-scope
      class="flex w-full max-w-88 flex-col items-start gap-4"
    >
      <!-- The width is an inline style, which the layout does not observe: udxLayoutWatch names the value that changes with it. -->
      <div
        udxLayout
        [udxLayoutWatch]="wide()"
        data-card="watched"
        [style.width]="wide() ? '100%' : '50%'"
        class="h-20 rounded-2xl bg-tertiary-container"
      ></div>
      <udx-button
        size="small"
        [label]="wide() ? 'Narrow' : 'Widen'"
        (click)="toggle()"
      />
    </div>
  `,
})
export class MotionLayoutWatchAngular {
  protected readonly wide = signal(false);

  protected toggle(): void {
    this.wide.update((value) => !value);
  }
}

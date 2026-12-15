import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'app-replay-from-state',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- The press dips the button. The card's layout watches wide: once the host has the new width,
         the card glides from its old box to its new one. -->
    <div class="flex w-full flex-col items-start gap-4">
      <udx-button
        udxPress="dip"
        size="small"
        [label]="wide() ? 'Narrow' : 'Widen'"
        (click)="wide.set(!wide())"
      />
      <div
        udxLayout
        [udxLayoutWatch]="wide()"
        [style.width]="wide() ? '100%' : '50%'"
        class="rounded-2xl bg-surface-container-high p-4"
      >
        Now playing
      </div>
    </div>
  `,
})
export class ReplayFromState {
  protected readonly wide = signal(false);
}

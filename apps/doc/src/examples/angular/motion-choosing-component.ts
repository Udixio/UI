import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// The trigger attribute goes on the component's own tag. Its host has no box, so the press moves the Button's own <button>.
@Component({
  selector: 'app-save-and-share',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- gap spaces the buttons: a structural utility such as space-x-4 would not reach them. -->
    <div class="flex flex-wrap items-center gap-4">
      <udx-button udxPress="dip" size="small" label="Save" />
      <!-- Each new value of the count replays the shake. -->
      <udx-button
        udxChange="shake"
        [udxChangeWatch]="shares()"
        size="small"
        variant="tonal"
        label="Share"
        (click)="shares.update((value) => value + 1)"
      />
    </div>
  `,
})
export class SaveAndShare {
  protected readonly shares = signal(0);
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Switch } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// Each name plays its motion while it is listed.
defineMotion('half-turn', {
  keyframes: { rotate: 180 },
});
defineMotion('dim', { keyframes: { opacity: 0.5 } });

@Component({
  selector: 'docs-motion-app-states-angular',
  standalone: true,
  imports: [Switch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-4">
      <div class="flex items-center gap-3">
        <span class="text-body-large">Open</span>
        <udx-switch aria-label="Open" [(checked)]="open" />
      </div>
      <div class="flex items-center gap-3">
        <span class="text-body-large">Busy</span>
        <udx-switch aria-label="Busy" [(checked)]="busy" />
      </div>
      <figure
        [udxMotionStates]="states"
        [udxMotionState]="active"
        class="grid h-24 w-40 place-items-center
          rounded-2xl bg-primary-container
          text-label-large text-on-primary-container"
      >
        Card
      </figure>
    </div>
  `,
})
export class MotionAppStatesAngular {
  protected open = false;
  protected busy = false;
  protected readonly states = {
    open: 'half-turn',
    busy: 'dim',
  };

  /** The app states that hold now. */
  protected get active() {
    return [this.open && 'open', this.busy && 'busy'];
  }
}

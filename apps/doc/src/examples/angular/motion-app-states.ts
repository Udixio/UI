import { Component } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion, Switch } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// Each name plays its motion while it is listed.
defineMotion('half-turn', {
  keyframes: { rotate: 180 },
});
defineMotion('dim', { keyframes: { opacity: 0.5 } });

@Component({
  selector: 'docs-motion-app-states-angular',
  imports: [Motion, Switch],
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
      <!-- A name that leaves the list gives it back. -->
      <figure
        [udxMotionStates]="states"
        [udxMotionState]="[open && 'open', busy && 'busy']"
        class="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
      >
        Card
      </figure>
    </div>
  `,
})
export class MotionAppStatesAngular {
  protected open = false;
  protected busy = false;
  protected readonly states = { open: 'half-turn', busy: 'dim' };
}

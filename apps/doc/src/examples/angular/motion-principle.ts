import { Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'app-saved',
  imports: [Button, Motion],
  template: `<udx-button label="Toggle" (click)="open.set(!open())" />
    @if (open()) {
      <p udxPresence="fade">Saved to your library</p>
    }`,
})
export class Saved {
  open = signal(true);
}

import { Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// The panel is a component of its own. Its element is in its own template, so the @if below does not wait for its exit:
// udxPresence goes on the panel's host element, in this template, and Angular keeps the host until the exit has played.
@Component({
  selector: 'docs-panel',
  template: `<p>Saved to your library</p>`,
})
export class Panel {}

@Component({
  imports: [Button, Motion, Panel],
  template: `
    <udx-button label="Toggle the panel" (click)="open.set(!open())" />
    @if (open()) {
      <docs-panel udxPresence="fade" />
    }
  `,
})
export class Page {
  protected readonly open = signal(true);
}

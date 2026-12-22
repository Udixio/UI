import { Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';

/** Elements that an `@if` removes, with a presence on them or inside them: each stays until its exit has played. */
@Component({
  selector: 'app-exits',
  imports: [Button, Motion],
  template: `
    <section class="flex flex-col items-start gap-4 p-6">
      <udx-button label="Toggle the notice" (click)="toggle(notice)" />
      @if (notice()) {
        <p udxPresence="fade">Your changes are saved.</p>
      }

      <udx-button label="Toggle the panel" (click)="toggle(panel)" />
      @if (panel()) {
        <section aria-label="Panel">
          <p udxPresence="fade">Three files are shared.</p>
        </section>
      }
    </section>
  `,
})
export class Exits {
  protected readonly notice = signal(true);
  protected readonly panel = signal(true);

  protected toggle(shown: typeof this.notice): void {
    shown.update((value) => !value);
  }
}

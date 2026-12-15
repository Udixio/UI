import { Component, signal } from '@angular/core';
import { Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-card',
  imports: [Motion],
  template: `
    <!-- A layout does not observe the inline style. udxLayoutWatch names the value that changes with it: each change of
      the value moves the card, once the new width is applied. -->
    <div
      udxLayout
      [udxLayoutWatch]="wide()"
      [style.width]="wide() ? '100%' : '50%'"
      class="h-16 rounded-2xl bg-primary"
      (click)="wide.set(!wide())"
    ></div>
  `,
})
export class Card {
  protected readonly wide = signal(false);
}

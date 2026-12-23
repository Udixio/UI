import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { Switch } from '@udixio/ui-angular';

@Component({
  selector: 'app-dark-mode-switch',
  imports: [Switch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-switch
      aria-label="Dark mode"
      [checked]="dark()"
      (checkedChange)="change($event)"
    />
  `,
})
export class DarkModeSwitch {
  private readonly root = inject(DOCUMENT).documentElement;
  protected readonly dark = signal(false);

  constructor() {
    // After render: the server does not know the choice.
    afterNextRender(() =>
      this.dark.set(this.root.classList.contains('dark')),
    );
  }

  protected change(next: boolean) {
    this.root.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    this.dark.set(next);
  }
}

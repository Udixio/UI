import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-motion-layout-trigger-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      data-motion-scope
      class="flex w-full max-w-88 flex-col items-start gap-3"
    >
      <!-- The layout trigger: the card moves from its old box to its new one whenever its box changes. -->
      <div
        udxLayout
        data-card="top"
        [attr.data-open]="open() || null"
        class="flex h-16 w-full items-center gap-3 rounded-2xl bg-surface-container-high px-4 data-[open]:h-40"
      >
        <span class="size-10 shrink-0 rounded-xl bg-tertiary-container"></span>
        <span class="flex min-w-0 flex-col">
          <span class="text-title-medium text-on-surface">Night drive</span>
          <span class="text-body-small text-on-surface-variant">Low tide</span>
        </span>
      </div>
      <div
        udxLayout
        data-card="bottom"
        class="flex h-16 w-full items-center rounded-2xl bg-surface-container px-4 text-body-large text-on-surface"
      >
        Up next: Harbour
      </div>
      <udx-button
        size="small"
        [label]="open() ? 'Close' : 'Expand'"
        (click)="toggle()"
      />
    </div>
  `,
})
export class MotionLayoutTriggerAngular {
  protected readonly open = signal(false);

  protected toggle(): void {
    this.open.update((value) => !value);
  }
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// An exit plays forward, from the first keyframe to the last.
defineMotion('fade-out', {
  keyframes: [{ opacity: 1 }, { opacity: 0 }],
});

const NOTE = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-secondary-container text-label-large',
  'text-on-secondary-container',
].join(' ');

@Component({
  selector: 'docs-motion-presence-exit-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-6">
      <udx-button
        size="small"
        [label]="shown() ? 'Hide the note' : 'Show the note'"
        (click)="shown.set(!shown())"
      />
      <!-- The note appears at once; its exit fades it out when it is hidden. -->
      @if (shown()) {
        <div [udxPresence]="{ exit: 'fade-out' }" [class]="note">Note</div>
      }
    </div>
  `,
})
export class MotionPresenceExitAngular {
  protected readonly shown = signal(false);
  protected readonly note = NOTE;
}

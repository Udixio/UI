import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// A like pops the button: it grows to 135 % and comes back, on the fast spatial spring.
defineMotion('like-pop', {
  keyframes: [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }],
  timing: 'spring.fast.spatial',
});

@Component({
  selector: 'docs-motion-emphasis-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-4">
      <!-- Each new count replays the pop. -->
      <udx-button
        udxChange="like-pop"
        [udxChangeWatch]="likes()"
        size="small"
        label="Like"
        (click)="likes.update((count) => count + 1)"
      />
      <p class="text-body-medium text-on-surface-variant">
        Likes: {{ likes() }}
      </p>
    </div>
  `,
})
export class MotionEmphasisAngular {
  protected readonly likes = signal(0);
}

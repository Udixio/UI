import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-angular';

// headline: each word rises and fades in, in turn, each time its line is shown.
defineMotion('headline', {
  keyframes: [
    { opacity: 0, y: 12 },
    { opacity: 1, y: 0 },
  ],
});

const LINES = [
  'Every word arrives in turn, and is read once.',
  'The light comes in slowly, one word at a time.',
  'Let the last word settle.',
];

@Component({
  selector: 'docs-motion-text-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-4">
      <!-- One paragraph per line: the others are hidden, and their words are not rewritten. -->
      @for (text of lines; track text; let index = $index) {
        <p
          [udxPresence]="{ enter: 'headline', exit: 'none' }"
          udxMotionSplit="words"
          [udxMotionPresent]="line() === index"
          class="text-headline-medium text-on-surface"
        >
          {{ text }}
        </p>
      }
      <udx-button size="small" label="Next line" (click)="next()" />
    </div>
  `,
})
export class MotionTextAngular {
  protected readonly lines = LINES;
  protected readonly line = signal(0);

  protected next(): void {
    this.line.update((line) => (line + 1) % LINES.length);
  }
}

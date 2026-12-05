import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

@Component({
  selector: 'docs-motion-split-angular',
  standalone: true,
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host is the block the headline fills, as the React root is: its width is the one of the headline.
  host: { class: 'block max-w-80' },
  template: `
    <!-- The words rise in turn as the headline enters the view, and a screen reader reads the sentence once. -->
    <h2
      data-headline
      udxInView="rise"
      udxMotionSplit="words"
      class="text-headline-medium text-on-surface"
    >
      Every word arrives in turn, and is read once.
    </h2>
  `,
})
export class MotionSplitAngular {}

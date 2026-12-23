import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  signal,
} from '@angular/core';
import { Button, Motion } from '@udixio/ui-angular';
import { defineMotion } from '@udixio/motion';
import { morph } from '@udixio/motion/svg';

// The check is drawn once, when it enters the view.
defineMotion('check-draw', {
  keyframes: [{ draw: 0 }, { draw: 1 }],
  timing: {
    duration: 'duration.extraLong1',
    easing: 'easing.standard',
  },
});

const PLAY = 'M8 5 L19 12 L8 19 Z';
const PAUSE = 'M7 5 H10 V19 H7 Z M14 5 H17 V19 H14 Z';

@Component({
  selector: 'docs-motion-svg-angular',
  standalone: true,
  imports: [Button, Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start gap-6">
      <div class="flex items-center gap-6">
        <svg
          viewBox="0 0 48 48"
          class="size-20 text-primary"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          aria-hidden="true"
        >
          <path
            udxInView="check-draw"
            d="M44 24A20 20 0 1 1 4 24A20 20 0 1 1 44 24Z M16 25L22 31L33 19"
          />
        </svg>
        <svg
          viewBox="0 0 24 24"
          class="size-16 text-primary"
          fill="currentColor"
          aria-hidden="true"
        >
          <path #icon d="M8 5 L19 12 L8 19 Z" />
        </svg>
      </div>
      <udx-button
        size="small"
        label="Morph"
        toggleable
        [pressed]="pressed()"
        (pressedChange)="morph($event)"
      />
    </div>
  `,
})
export class MotionSvgAngular {
  @ViewChild('icon', { static: true })
  private readonly icon!: ElementRef<SVGPathElement>;

  protected readonly pressed = signal(false);
  private morphing?: ReturnType<typeof morph>;

  protected morph(pressed: boolean): void {
    this.pressed.set(pressed);
    // A new morph continues from the shape the icon has reached.
    this.morphing?.cancel();
    this.morphing = morph(this.icon.nativeElement, pressed ? PAUSE : PLAY, {
      timing: 'spring.default.spatial',
    });
  }
}

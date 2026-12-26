import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { defineMotion } from '@udixio/motion';
import { Motion } from '@udixio/ui-angular';

// A lane waits on the left, hidden by its classes. Its state brings it into the mix, and gives it back when the state ends.
defineMotion('lane-in', { keyframes: { opacity: 1, x: 0 } });

const STEPS = [
  { lane: 'Drums', text: 'Start with the drums: they set the pace.' },
  { lane: 'Bass', text: 'Add the bass, and the groove holds together.' },
  {
    lane: 'Voice',
    text: 'Then the voice, on top of a mix that is ready for it.',
  },
];

@Component({
  selector: 'docs-motion-recipe-scroll-steps-angular',
  standalone: true,
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex w-full justify-center' },
  template: `
    <div
      #box
      role="region"
      aria-label="Build a mix"
      tabindex="0"
      class="relative h-96 w-full max-w-88 snap-y snap-mandatory overflow-y-auto rounded-3xl bg-surface-container"
    >
      <div
        aria-hidden="true"
        class="sticky top-0 z-10 flex h-48 flex-col justify-center gap-2 overflow-clip bg-surface-container-high px-5"
      >
        @for (item of steps; track item.lane) {
          <div
            [udxMotionStates]="{ in: 'lane-in' }"
            [udxMotionState]="[$index <= step() && 'in']"
            class="-translate-x-24 rounded-2xl bg-tertiary-container px-4 py-3 text-title-small text-on-tertiary-container opacity-0"
          >
            {{ item.lane }}
          </div>
        }
      </div>
      @for (item of steps; track item.lane) {
        <section
          #section
          class="flex h-48 snap-end flex-col justify-center gap-1 px-5"
        >
          <p class="text-title-medium text-on-surface">{{ item.lane }}</p>
          <p class="text-body-medium text-on-surface-variant">
            {{ item.text }}
          </p>
        </section>
      }
    </div>
  `,
})
export class MotionRecipeScrollStepsAngular {
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly sections = viewChildren<ElementRef<HTMLElement>>('section');

  protected readonly steps = STEPS;

  protected readonly step = signal(-1);

  constructor() {
    const destroyRef = inject(DestroyRef);

    // The scroll only chooses the step. The margin has no limit above, so that a step the reader has passed stays reached.
    afterNextRender(() => {
      const sections = this.sections().map((section) => section.nativeElement);
      const observer = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries) {
            const index = sections.indexOf(target as HTMLElement);
            this.step.update((step) =>
              isIntersecting
                ? Math.max(step, index)
                : Math.min(step, index - 1),
            );
          }
        },
        { root: this.box().nativeElement, rootMargin: '99999px 0px -25% 0px' },
      );
      sections.forEach((section) => observer.observe(section));
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}

import type { OnDestroy } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  afterNextRender,
  computed,
  signal,
} from '@angular/core';
import { Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// The pieces, in the order they arrive. The pin lasts the frame's height less the stage's (its travel): each piece moves in over a third of it.
const PIECES = [
  'Chapter one: the idea',
  'Chapter two: the build',
  'Chapter three: the launch',
];

type Scene = { top: number; travel: number; root: HTMLElement };

// A pinned scene: the stage stays on screen while the page scrolls past its tall frame, and each piece moves in on its own range.
@Component({
  selector: 'docs-motion-recipe-pinned-scene-angular',
  standalone: true,
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host takes the frame's height, so that the sticky stage has the tall frame to pin within.
  host: { class: 'block h-full w-full' },
  template: `
    <div #frame class="relative h-full w-full max-w-md">
      <div
        #stage
        class="sticky top-0 flex h-svh flex-col items-center justify-center gap-4 overflow-clip"
      >
        @for (piece of pieces(); track piece.text) {
          <p
            [udxScroll]="piece.scroll"
            class="rounded-3xl bg-tertiary-container px-5 py-4 text-title-small text-on-tertiary-container"
          >
            {{ piece.text }}
          </p>
        }
      </div>
    </div>
  `,
})
export class MotionRecipePinnedSceneAngular implements OnDestroy {
  @ViewChild('frame', { static: true })
  private readonly frame!: ElementRef<HTMLElement>;

  @ViewChild('stage', { static: true })
  private readonly stage!: ElementRef<HTMLElement>;

  private readonly scene = signal<Scene | null>(null);
  private observer?: ResizeObserver;

  protected readonly pieces = computed(() => {
    const current = this.scene();
    if (current === null) return [];
    const step = current.travel / PIECES.length;
    return PIECES.map((text, index) => {
      const start = current.top + index * step;
      return {
        text,
        scroll: {
          motion: 'rise',
          track: 'container' as const,
          container: current.root,
          range: [`${start}px`, `${start + step}px`] as [string, string],
        },
      };
    });
  });

  // The ranges are px numbers counted from the top of the document, so they are measured again when the frame or the stage
  // changes size, or the document does (a resize, or the text above the frame wrapping differently). `afterNextRender` runs in
  // the browser only, while `ngAfterViewInit` also runs on the server, where there is nothing to measure.
  constructor() {
    afterNextRender(() => {
      this.observer = new ResizeObserver(() => this.measure());
      this.observer.observe(this.frame.nativeElement);
      this.observer.observe(this.stage.nativeElement);
      this.observer.observe(document.documentElement);
      this.measure();
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private measure(): void {
    const box = this.frame.nativeElement.getBoundingClientRect();
    this.scene.set({
      top: box.top + window.scrollY,
      travel:
        box.height - this.stage.nativeElement.getBoundingClientRect().height,
      root: document.documentElement,
    });
  }
}

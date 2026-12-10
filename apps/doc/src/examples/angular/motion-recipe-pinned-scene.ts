import type { AfterViewInit } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  signal,
} from '@angular/core';
import { Motion } from '@udixio/ui-angular';
import '@udixio/motion/presets';

// The pieces, in the order they arrive: each moves in over 360 px of scroll, starting 240 px after the one before it.
const PIECES = [
  'Chapter one: the idea',
  'Chapter two: the build',
  'Chapter three: the launch',
];
const STEP = 240;
const SPAN = 360;

type Scene = { top: number; root: HTMLElement };

// A pinned scene: the stage stays on screen while the page scrolls past its tall frame, and each piece moves in on its own range.
@Component({
  selector: 'docs-motion-recipe-pinned-scene-angular',
  standalone: true,
  imports: [Motion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host takes the frame's height, so that the sticky stage has the tall frame to pin within.
  host: { class: 'block h-full w-full' },
  template: `
    <div #frame data-markdown-ignore class="relative h-full w-full max-w-md">
      <div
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
export class MotionRecipePinnedSceneAngular implements AfterViewInit {
  @ViewChild('frame', { static: true })
  private readonly frame!: ElementRef<HTMLElement>;

  private readonly scene = signal<Scene | null>(null);

  protected readonly pieces = computed(() => {
    const current = this.scene();
    if (current === null) return [];
    return PIECES.map((text, index) => {
      const start = current.top + index * STEP;
      return {
        text,
        scroll: {
          motion: 'rise',
          track: 'container' as const,
          container: current.root,
          range: [`${start}px`, `${start + SPAN}px`] as [string, string],
        },
      };
    });
  });

  // The ranges count from the top of the document, so the frame is measured once it is on the page.
  ngAfterViewInit(): void {
    this.scene.set({
      top:
        this.frame.nativeElement.getBoundingClientRect().top + window.scrollY,
      root: document.documentElement,
    });
  }
}

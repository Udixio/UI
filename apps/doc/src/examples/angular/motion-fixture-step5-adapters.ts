// The Angular reading of the ten scenarios of the step 5b fixture (spec §8, D2; the parity table §7.2). One component takes the figure it
// shows as an input. Its readouts are written by the shared module, once the card is rendered. Not a documentation example.
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Button, Card, Motion, Switch } from '@udixio/ui-angular';
import {
  BREATHE,
  CARD_CLASS,
  GLIDE,
  LIFT,
  PULSE,
  READOUT_CLASS,
  RISE,
  bindingText,
  countsText,
  namesText,
  observeReadout,
  sameAttachmentText,
  type AdapterFigure,
} from '../../components/motion/step5-adapters';

@Component({
  selector: 'docs-motion-fixture-step5-adapters-angular',
  imports: [Button, Card, Motion, Switch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-4">
      @switch (figure()) {
        @case ('A1') {
          <udx-switch
            aria-label="Shown"
            [checked]="isShown()"
            (checkedChange)="shown.set($event)"
          />
          @if (isShown()) {
            <div
              #card
              data-step5-card="A1-angular"
              [class]="cardClass"
              [udxPresence]="rise"
              [udxChange]="{ motion: pulse, watch: 0 }"
              [udxInView]="lift"
              [udxHover]="lift"
              [udxFocus]="lift"
              [udxPress]="lift"
              [udxScroll]="lift"
              [udxPointer]="{ motion: glide, axis: 'x' }"
              [udxLoop]="{ motion: breathe, paused: false }"
              udxLayout
              [udxMotionStates]="{ open: lift }"
              udxMotionState="open"
            >
              Card
            </div>
          }
          <p data-readout [class]="readoutClass">{{ observed() }}</p>
        }
        @case ('A2') {
          <udx-button label="Change" (click)="count.set(count() + 1)" />
          <div
            #card
            data-step5-card="A2-angular"
            [class]="cardClass"
            [udxHover]="lift"
            [udxChange]="{ motion: pulse, watch: count() }"
          >
            Card
          </div>
          <p data-readout [class]="readoutClass">{{ observed() }}</p>
        }
        @case ('A7') {
          <udx-button label="Change" (click)="count.set(count() + 1)" />
          <div
            #card
            data-step5-card="A7-angular"
            [class]="cardClass"
            [udxHover]="lift"
            [udxChange]="{ motion: pulse, watch: count() }"
            [udxLoop]="{ motion: breathe, paused: count() % 2 === 1 }"
          >
            Card
          </div>
          <p data-readout [class]="readoutClass">{{ observed() }}</p>
        }
        @case ('A3') {
          <udx-switch
            aria-label="Shown"
            [checked]="isShown()"
            (checkedChange)="shown.set($event)"
          />
          @for (item of isShown() ? items : noItems; track item) {
            <div
              [attr.data-step5-card]="'A3-angular-' + item"
              [class]="cardClass"
              [udxPresence]="rise"
              udxMotionStagger="normal"
            >
              Card {{ item + 1 }}
            </div>
          }
        }
        @case ('A4') {
          <udx-switch
            aria-label="Shown"
            [checked]="isShown()"
            (checkedChange)="shown.set($event)"
          />
          <div
            data-step5-card="A4-angular"
            [class]="cardClass"
            [udxPresence]="rise"
            [udxMotionPresent]="isShown()"
          >
            Card
          </div>
        }
        @case ('A5') {
          <udx-switch
            aria-label="Shown"
            [checked]="isShown()"
            (checkedChange)="shown.set($event)"
          />
          <div
            data-step5-card="A5-angular-painted"
            [class]="cardClass"
            [udxPresence]="rise"
          >
            Painted
          </div>
          @if (isShown()) {
            <div
              data-step5-card="A5-angular-late"
              [class]="cardClass"
              [udxPresence]="rise"
            >
              Inserted
            </div>
          }
        }
        @case ('A6') {
          <udx-switch
            aria-label="Shown"
            [checked]="isShown()"
            (checkedChange)="shown.set($event)"
          />
          @if (isShown()) {
            <div
              data-step5-card="A6-angular-late"
              [class]="cardClass"
              [udxPresence]="rise"
            >
              Inserted
            </div>
          }
        }
        @case ('A8') {
          <udx-button label="Change" (click)="count.set(count() + 1)" />
          <div
            data-step5-card="A8-angular"
            [class]="cardClass"
            [udxChange]="{ motion: pulse, watch: count() }"
            (udxMotionStart)="starts.update((value) => value + 1)"
            (udxMotionEnd)="ends.update((value) => value + 1)"
          >
            <span
              data-step5-card="A8-angular-child"
              [udxChange]="{ motion: pulse, watch: count() }"
              >Child</span
            >
          </div>
          <p data-readout [class]="readoutClass">{{ counts() }}</p>
        }
        @case ('A9') {
          <udx-button label="Replay" (click)="m.play({ trigger: 'change' })" />
          <div
            #card
            #m="udxMotion"
            data-step5-card="A9-angular"
            [class]="cardClass"
            [udxChange]="{ motion: pulse, watch: 0 }"
          >
            Card
          </div>
          <p data-readout [class]="readoutClass">{{ observed() }}</p>
        }
        @case ('A10') {
          <udx-switch
            aria-label="Shown"
            [checked]="isShown()"
            (checkedChange)="shown.set($event)"
          />
          <udx-card
            data-step5-card="A10-angular"
            [udxPresence]="rise"
            [udxMotionPresent]="isShown()"
            >Body</udx-card
          >
        }
      }
    </div>
  `,
})
export class MotionFixtureStep5AdaptersAngular {
  /** The scenario this reading shows: A1 to A10. */
  readonly figure = input<AdapterFigure>();

  protected readonly cardClass = CARD_CLASS;
  protected readonly readoutClass = READOUT_CLASS;
  protected readonly rise = RISE;
  protected readonly lift = LIFT;
  protected readonly pulse = PULSE;
  protected readonly breathe = BREATHE;
  protected readonly glide = GLIDE;
  protected readonly items = [0, 1, 2];
  protected readonly noItems: number[] = [];

  /** The switch's state, once the reader has touched it; until then, the scenario's first state. */
  protected readonly shown = signal<boolean | undefined>(undefined);
  protected readonly isShown = computed(
    () =>
      this.shown() ??
      (['A1', 'A3', 'A10'] as (AdapterFigure | undefined)[]).includes(
        this.figure(),
      ),
  );
  protected readonly count = signal(0);
  protected readonly starts = signal(0);
  protected readonly ends = signal(0);
  protected readonly counts = computed(() =>
    countsText(this.starts(), this.ends()),
  );

  /** The readout the shared module writes for the card, once it is rendered; empty for the figures without one. */
  protected readonly observed = signal('');

  private readonly card = viewChild<ElementRef<HTMLElement>>('card');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.card()?.nativeElement;
      const describe = this.describeOf(this.figure());
      if (!element || !describe) return;
      const stop = observeReadout(element, describe, (text) =>
        this.observed.set(text),
      );
      destroyRef.onDestroy(stop);
    });
  }

  private describeOf(
    figure: AdapterFigure | undefined,
  ): ((element: Element) => string) | undefined {
    switch (figure) {
      case 'A1':
        return namesText;
      case 'A2':
      case 'A7':
        return sameAttachmentText;
      case 'A9':
        return bindingText;
      default:
        return undefined;
    }
  }
}

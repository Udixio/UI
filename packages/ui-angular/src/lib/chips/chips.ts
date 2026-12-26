import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import {
  chipsStyle,
  formatMessage,
  type ChipItem,
  type ChipsInterface,
  type ChipsProps,
  type ClassNameComponent,
  type ElementClasses,
  mergeClassNames,
} from '@udixio/core';
import { createChipsKeyboardController } from '@udixio/core/dom';
import { Chip } from '../chip/chip';
import { injectLocale } from '../locale/locale';
import { createStyle } from '../utils/create-style';

/**
 * A labelled collection of selectable or editable chips.
 * @status beta
 * @category Input
 * @devx Pass stable `ChipItem.id` values when the collection can be reordered and replace the list from `itemsChange`.
 * @a11y Renders a labelled list; each chip retains its native button or link semantics. The horizontal arrows, Home and End move the focus among the chips and the text field that adds them; a removable chip is followed by a button that removes it, out of the tab order, and Delete or Backspace removes the focused chip and gives the focus to its neighbour.
 * @limitations
 * - Does not virtualize large lists.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-chips',
  standalone: true,
  imports: [Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    <div #root [class]="styles()['chips']">
      <div role="list" [attr.aria-label]="resolvedLabel()" class="contents">
        @for (item of items(); track item.id ?? $index) {
          <udx-chip
            role="listitem"
            [label]="item.label"
            [icon]="item.icon"
            [variant]="item.variant ?? 'outlined'"
            [disabled]="item.disabled || false"
            [href]="item.href"
            [selected]="item.selected"
            [removable]="variant() === 'input' || item.removable || false"
            [editable]="variant() === 'input'"
            [draggable]="draggable()"
            (selectedChange)="replaceSelection($index, $event)"
            (editCommit)="replaceLabel($index, $event)"
            (remove)="removeItem($index)"
          />
        }
      </div>
      @if (variant() === 'input') {
        <input
          #newLabel
          type="text"
          [class]="styles()['input']"
          [attr.aria-label]="addLabel()"
          (blur)="addItem(newLabel)"
          (keydown.enter)="addItemOnEnter($event, newLabel)"
        />
      }
    </div>
  `,
})
export class Chips {
  /** Accessible name of the list. Defaults to the `chips.label` message, `Chips` in English. */
  readonly label = input<string>();
  readonly variant = input<ChipsProps['variant']>('input');
  readonly items = input.required<readonly ChipItem[]>();
  readonly scrollable = input(true, { transform: booleanAttribute });
  readonly draggable = input(false, { transform: booleanAttribute });
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<ChipsInterface> | ClassNameComponent<ChipsInterface>
  >();

  /** Notifies list changes caused by addition, selection, editing, or removal. */
  readonly itemsChange = output<ChipItem[]>();

  private readonly locale = injectLocale();
  protected readonly resolvedLabel = computed(
    () => this.label() ?? this.locale().messages.chips.label,
  );

  protected readonly addLabel = computed(() =>
    formatMessage(this.locale().messages.chips.add, {
      label: this.resolvedLabel(),
    }),
  );

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');

  protected readonly styles = createStyle(chipsStyle, () => ({
    label: this.resolvedLabel(),
    variant: this.variant(),
    items: [...this.items()],
    onItemsChange: () => undefined,
    scrollable: this.scrollable(),
    draggable: this.draggable(),
    className: mergeClassNames<ChipsInterface>(
      'chips',
      this.classes(),
      this.hostClass(),
    ),
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const controller = createChipsKeyboardController({
        root: this.root().nativeElement,
      });
      destroyRef.onDestroy(() => controller.destroy());
    });
  }

  protected addItem(field: HTMLInputElement): void {
    const label = field.value.trim();
    field.value = '';
    if (label) this.itemsChange.emit([...this.items(), { label }]);
  }

  protected addItemOnEnter(event: Event, field: HTMLInputElement): void {
    // Enter ends the composition of a word before it can add a chip, and an empty field leaves it to the form.
    if ((event as KeyboardEvent).isComposing || !field.value.trim()) return;
    event.preventDefault();
    this.addItem(field);
  }

  protected replaceSelection(index: number, selected: boolean): void {
    this.itemsChange.emit(
      this.items().map((item, itemIndex) =>
        itemIndex === index ? { ...item, selected } : item,
      ),
    );
  }

  protected replaceLabel(index: number, label: string): void {
    this.itemsChange.emit(
      this.items().map((item, itemIndex) =>
        itemIndex === index ? { ...item, label } : item,
      ),
    );
  }

  protected removeItem(index: number): void {
    this.itemsChange.emit(
      this.items().filter((_item, itemIndex) => itemIndex !== index),
    );
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  type OnInit,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  chipStyle,
  getChipSelectionTransition,
  type ChipInterface,
  type ChipProps,
  type ClassNameComponent,
  type ComponentMotion,
  type ElementClasses,
  formatMessage,
  mergeClassNames,
} from '@udixio/core';
import {
  focusTextEnd,
  getChipSurfaceTransition,
  resolveComponentMotion,
} from '@udixio/core/dom';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iClose } from '@udixio/icons-rounded-400/close';
import { Icon } from '../icon/icon';
import { injectLocale } from '../locale/locale';
import { StateLayer } from '../state-layer/state-layer';
import { createControllableState } from '../utils/create-controllable-state';
import { createStyle } from '../utils/create-style';

/**
 * A compact action, link, editable value, or selectable option.
 * @status beta
 * @category Action
 * @devx Bind `selected` and `selectedChange` for controlled selection, or initialize with `defaultSelected`.
 * @a11y Uses a native button or link and exposes `aria-pressed` only in selection mode. A removable chip is followed by its remove button, named by the `chips.remove` message and out of the tab order; Backspace and Delete also remove it. F2 edits an editable one, and so does Enter when it does not select it.
 * @limitations
 * - The delayed edit-on-focus behavior remains specific to the React adapter.
 * - `class` goes to the chip: one that places it in its parent (`flex-1`, `ms-auto`) goes to the `removable` element of `classes`, around a chip and its remove button.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-chip',
  standalone: true,
  imports: [Icon, StateLayer, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    @if (removable()) {
      <!-- The wrapper stays during an edition, so that the chip keeps its element. -->
      <span [class]="styles()['removable']">
        <ng-container [ngTemplateOutlet]="chip" />
        @if (!isEditing()) {
          <!-- A press leaves the focus where it is. -->
          <button
            type="button"
            tabindex="-1"
            [disabled]="disabled()"
            [attr.aria-label]="removeLabel()"
            [class]="styles()['removeButton']"
            (mousedown)="$event.preventDefault(); $event.stopPropagation()"
            (click)="requestRemoval($event)"
          ></button>
        }
      </span>
    } @else {
      <ng-container [ngTemplateOutlet]="chip" />
    }

    <ng-template #chip>
      @if (href()) {
        <a
          [class]="styles()['chip']"
          [style.transition]="hostTransition()"
          [attr.href]="disabled() ? null : href()"
          [attr.aria-disabled]="disabled() || null"
          [attr.aria-pressed]="selectable() ? isSelected() : null"
          [attr.draggable]="!disabled() && draggable()"
          [attr.tabindex]="disabled() || isEditing() ? -1 : null"
          (click)="activate($event)"
          (dblclick)="startEditing($event)"
          (focus)="isFocused.set(true)"
          (blur)="handleBlur($event)"
          (keydown)="handleKeydown($event)"
          (dragstart)="handleDragStart()"
          (dragend)="isDragging.set(false)"
        >
          <ng-container [ngTemplateOutlet]="content" />
        </a>
      } @else {
        <button
          type="button"
          [class]="styles()['chip']"
          [style.transition]="hostTransition()"
          [disabled]="disabled()"
          [attr.tabindex]="isEditing() ? -1 : null"
          [attr.aria-pressed]="selectable() ? isSelected() : null"
          [attr.draggable]="!disabled() && draggable()"
          (click)="activate($event)"
          (dblclick)="startEditing($event)"
          (focus)="isFocused.set(true)"
          (blur)="handleBlur($event)"
          (keydown)="handleKeydown($event)"
          (dragstart)="handleDragStart()"
          (dragend)="isDragging.set(false)"
        >
          <ng-container [ngTemplateOutlet]="content" />
        </button>
      }
    </ng-template>

    <ng-template #content>
      @if (interactive() && !disabled() && !isEditing()) {
        <udx-state-layer
          [class]="styles()['stateLayer']"
          [colorName]="stateColor()"
          [motion]="stateLayerMotion()"
          stateClassName="state-ripple-group-[chip]"
        />
      }
      @if (resolvedIcon()) {
        <udx-icon
          [icon]="resolvedIcon()!"
          [class]="styles()['leadingIcon']"
        />
      }
      @if (isEditing()) {
        <!-- The browser writes in this element: its text is only set when the edition starts. -->
        <span
          #editedLabel
          contenteditable="true"
          role="textbox"
          spellcheck="false"
          [attr.aria-label]="label()"
          [class]="styles()['label']"
          [textContent]="label()"
          (input)="handleInput($event)"
          (blur)="commitEditing()"
        ></span>
      } @else {
        <span [class]="styles()['label']" [textContent]="label()"></span>
      }
      @if (removable() && !isEditing()) {
        <span aria-hidden="true" [class]="styles()['trailingIcon']">
          <udx-icon [icon]="removeIcon" class="size-full" />
        </span>
      }
    </ng-template>
  `,
})
export class Chip implements OnInit {
  readonly label = input.required<string>();
  readonly variant = input<ChipProps['variant']>('outlined');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly icon = input<ChipProps['icon']>();
  readonly href = input<string>();
  readonly selected = input<boolean | undefined>(undefined);
  readonly defaultSelected = input<boolean | undefined>(undefined, {
    transform: (value) =>
      value === undefined ? undefined : booleanAttribute(value),
  });
  /** Shows a trailing action that requests removal through the `remove` output. */
  readonly removable = input(false, { transform: booleanAttribute });
  readonly draggable = input(false, { transform: booleanAttribute });
  readonly editable = input(false, { transform: booleanAttribute });
  readonly editing = input<boolean | undefined>(undefined);
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<ChipInterface> | ClassNameComponent<ChipInterface>
  >();
  /** The motion of the selection colour change, on the surface and on the state layer alike; a 300 ms curve by default. */
  readonly motion = input<ComponentMotion>();

  /** The chip's surface transition, from its motion. */
  protected readonly hostTransition = computed(() =>
    getChipSurfaceTransition(this.motion()),
  );
  /** The state layer's motion, which takes the same timing as the surface. */
  protected readonly stateLayerMotion = computed(() =>
    resolveComponentMotion(this.motion()),
  );

  readonly selectedChange = output<boolean>();
  /** Requests removal of this chip. */
  readonly remove = output<void>();
  /** Requests entry into inline editing mode. */
  readonly editStart = output<void>();
  /** Commits inline editing with the normalized label. */
  readonly editCommit = output<string>();
  /** Cancels inline editing. */
  readonly editCancel = output<void>();
  /** Emits every inline label change. */
  readonly valueChange = output<string>();

  private readonly selection = createControllableState({
    value: this.selected,
    defaultValue: computed(() => this.defaultSelected() ?? false),
    onChange: (value) => this.selectedChange.emit(value),
    componentName: 'Chip',
    stateName: 'selected',
  });
  private readonly internalEditing = signal(false);
  protected readonly editValue = signal('');
  private readonly editedLabel =
    viewChild<ElementRef<HTMLElement>>('editedLabel');
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly isSelected = this.selection.value;
  protected readonly isFocused = signal(false);
  protected readonly isDragging = signal(false);
  protected readonly isEditing = computed(() => {
    const controlledEditing = this.editing();
    return (
      this.editable() && (controlledEditing ?? this.internalEditing())
    );
  });
  protected readonly selectable = computed(
    () =>
      this.selected() !== undefined || this.defaultSelected() !== undefined,
  );
  protected readonly interactive = computed(
    () =>
      this.selectable() ||
      this.removable() ||
      !!this.href() ||
      this.editable(),
  );
  protected readonly resolvedIcon = computed(() =>
    this.isSelected() ? iCheck : this.icon(),
  );
  protected readonly stateColor = computed(() =>
    this.isSelected() ? 'on-secondary-container' : 'on-surface-variant',
  );
  protected readonly removeIcon = iClose;
  private readonly locale = injectLocale();
  /** The accessible name of the remove button. */
  protected readonly removeLabel = computed(() =>
    formatMessage(this.locale().messages.chips.remove, { label: this.label() }),
  );
  protected readonly styles = createStyle(chipStyle, () => ({
    motion: this.motion(),
    label: this.label(),
    variant: this.variant(),
    disabled: this.disabled(),
    icon: this.resolvedIcon(),
    href: this.href(),
    selected: this.selected(),
    defaultSelected: this.defaultSelected(),
    onSelectedChange: undefined,
    onRemove: this.removable() ? () => undefined : undefined,
    draggable: this.draggable(),
    editable: this.editable(),
    editing: this.editing(),
    onEditStart: undefined,
    onEditCommit: undefined,
    onEditCancel: undefined,
    onChange: undefined,
    isSelected: this.isSelected(),
    isFocused: this.isFocused(),
    isInteractive: this.interactive(),
    isDragging: this.isDragging(),
    isEditing: this.isEditing(),
    trailingIcon: this.removable() && !this.isEditing(),
    className: mergeClassNames<ChipInterface>(
      'chip',
      this.classes(),
      this.hostClass(),
    ),
  }));

  ngOnInit(): void {
    this.selection.initialize();
    this.editValue.set(this.label());
  }

  protected activate(event: Event): void {
    if (this.disabled()) {
      event.preventDefault();
      return;
    }
    if (!this.selectable()) return;

    const transition = getChipSelectionTransition({
      disabled: false,
      selected: this.isSelected(),
    });
    if (transition.nextSelected !== undefined) {
      this.selection.set(transition.nextSelected);
    }
  }

  protected startEditing(event: Event): void {
    if (this.disabled() || !this.editable()) return;
    event.preventDefault();
    this.editValue.set(this.label());
    if (this.editing() === undefined) this.internalEditing.set(true);
    this.editStart.emit();
    this.afterRender(() => {
      const element = this.editedLabel()?.nativeElement;
      if (element) focusTextEnd(element);
    });
  }

  protected handleInput(event: Event): void {
    if (!this.isEditing()) return;
    const value = (event.currentTarget as HTMLElement).innerText;
    this.editValue.set(value);
    this.valueChange.emit(value);
  }

  protected handleBlur(event: FocusEvent): void {
    if (
      event.relatedTarget instanceof Node &&
      (event.currentTarget as HTMLElement).contains(event.relatedTarget)
    ) {
      return;
    }
    this.isFocused.set(false);
  }

  protected handleKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;

    if (this.isEditing()) {
      // Enter ends the composition of a word before it can end the edition.
      if (event.isComposing) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        this.commitEditing();
        this.returnFocus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        if (this.editing() === undefined) this.internalEditing.set(false);
        this.editCancel.emit();
        this.returnFocus();
      }
      return;
    }

    if (
      this.editable() &&
      (event.key === 'F2' || (event.key === 'Enter' && !this.selectable()))
    ) {
      this.startEditing(event);
      return;
    }
    if (
      this.href() &&
      this.selectable() &&
      (event.key === ' ' || event.key === 'Spacebar')
    ) {
      event.preventDefault();
      this.activate(event);
      return;
    }
    if (
      this.removable() &&
      ['Backspace', 'Delete', 'Del'].includes(event.key)
    ) {
      event.preventDefault();
      this.remove.emit();
    }
  }

  protected handleDragStart(): void {
    if (!this.disabled() && this.draggable()) this.isDragging.set(true);
  }

  protected requestRemoval(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.disabled()) this.remove.emit();
  }

  /** Runs once the view shows the last change of the edition. */
  private afterRender(callback: () => void): void {
    afterNextRender({ read: callback }, { injector: this.injector });
  }

  /** The text that held the focus goes away with the edition: the chip takes the focus back. */
  private returnFocus(): void {
    this.afterRender(() => {
      if (this.isEditing()) return;
      this.host.querySelector<HTMLElement>('button, a')?.focus();
    });
  }

  protected commitEditing(): void {
    // Its element also loses the focus when a key has just ended the edition.
    if (!this.isEditing()) return;
    const value = this.editValue().trim();
    if (this.editing() === undefined) this.internalEditing.set(false);
    if (!value && this.removable()) {
      this.remove.emit();
      return;
    }
    this.editCommit.emit(value);
  }
}

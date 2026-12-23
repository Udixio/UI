import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  type OnInit,
} from '@angular/core';
import {
  findSelectedOption,
  mergeClassNames,
  resolveTextFieldFloating,
  selectStyle,
  type ClassNameComponent,
  type ElementClasses,
  type SelectInterface,
  type SelectProps,
} from '@udixio/core';
import {
  createSelectController,
  createTextFieldLabelController,
  type SelectController,
  type TextFieldLabelController,
} from '@udixio/core/dom';
import { iArrowDropDown } from '@udixio/icons-rounded-400/arrow_drop_down';
import { iArrowDropUp } from '@udixio/icons-rounded-400/arrow_drop_up';
import { Icon } from '../icon/icon';
import { Menu } from '../menu/menu';
import { MenuItem } from '../menu/menu-item';
import { createControllableState } from '../utils/create-controllable-state';
import { createStyle } from '../utils/create-style';

let nextSelectId = 0;

/**
 * Selects let people choose one option from a list that opens under a field.
 *
 * @status beta
 * @category Input
 * @devx
 * - `value` is controlled and supports `[(value)]`; `defaultValue` initializes uncontrolled use. `null` selects nothing.
 * - `options` holds the list: each option has a `value`, a `label`, and optional icons.
 * - `name` submits the value of the selected option with a form; `required` uses the native validation.
 * - Prefer it to `<udx-text-field type="select">`, which submits the label and has no keyboard opening.
 * @a11y
 * - The field is a button with `role="combobox"`, named by `label` and described by its supporting or error text.
 * - Enter, Space and the arrow keys open the list on the selected option, Home and End on the first and the last one, and a
 *   letter on the first option that starts with it. Escape and Tab close it. The focus returns to the field.
 * @limitations
 * - The options are a flat list of one choice: there are no groups and no multiple selection, and the person cannot type to
 *   filter them.
 * - An empty string is the value of a native "nothing selected": `required` rejects it.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-select',
  standalone: true,
  imports: [Icon, Menu, MenuItem],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The id belongs to the button.
  host: {
    class: '[&:not([hidden])]:contents',
    'data-motion-box': 'child',
    '[attr.id]': 'null',
  },
  template: `
    <div
      [class]="styles()['select']"
      (focusin)="hasFocus.set(true)"
      (focusout)="handleFocusOut($event)"
    >
      <!-- The whole field opens the list; a press on the button reaches here too. -->
      <fieldset
        #content
        role="presentation"
        [class]="styles()['content']"
        (click)="toggle()"
      >
        <div [class]="styles()['stateLayer']"></div>
        @if (leadingIcon()) {
          <div [class]="styles()['leadingIcon']">
            <udx-icon [icon]="leadingIcon()!" class="size-5" />
          </div>
        }
        <legend #legend aria-hidden="true" [class]="styles()['legend']">
          <span class="inline-flex -translate-y-1/2 opacity-0">{{
            label()
          }}</span>
        </legend>
        <div class="relative min-w-0 flex-1">
          <span [id]="labelId()" [class]="styles()['label']">{{
            label()
          }}</span>
          <!-- The core controller sets aria-controls while the list it points to exists. -->
          <!-- eslint-disable @angular-eslint/template/role-has-required-aria -->
          <button
            #trigger
            type="button"
            role="combobox"
            aria-haspopup="listbox"
            [class]="styles()['trigger']"
            [id]="resolvedId()"
            [disabled]="disabled()"
            [attr.aria-expanded]="isOpen()"
            [attr.aria-labelledby]="labelId()"
            [attr.aria-describedby]="describedBy()"
            [attr.aria-invalid]="!!errorText()?.length || null"
            [attr.aria-required]="required() || null"
          >
            <span [class]="styles()['value']">{{
              selectedOption()?.label ?? placeholder()
            }}</span>
          </button>
          <!-- eslint-enable @angular-eslint/template/role-has-required-aria -->
        </div>
        <div [class]="styles()['activeIndicator']"></div>
        <div [class]="styles()['trailingIcon']">
          <udx-icon [icon]="isOpen() ? openIcon : closedIcon" class="size-6" />
        </div>
        <!-- The form control: it submits the value, takes the browser's autofill, and holds the native validation. -->
        <select
          #nativeSelect
          aria-hidden="true"
          tabindex="-1"
          [class]="styles()['nativeSelect']"
          [attr.name]="name()"
          [disabled]="disabled()"
          [required]="required()"
          [attr.autocomplete]="autoComplete()"
          (change)="handleNativeChange()"
        >
          <option value="" [selected]="!selectedOption()"></option>
          @for (option of options(); track option.value) {
            <option
              [value]="option.value"
              [disabled]="option.disabled ?? false"
              [selected]="option === selectedOption()"
            >
              {{ option.label }}
            </option>
          }
        </select>
      </fieldset>

      @if (helperText()) {
        <p [class]="styles()['supportingText']" [id]="helperTextId()">
          {{ helperText() }}
        </p>
      }

      @if (isRendered()) {
        <div #popup popover="manual" [class]="styles()['popup']">
          <udx-menu
            purpose="selection"
            [accessibleLabel]="label()"
            [class]="styles()['menu']"
          >
            @for (option of options(); track option.value) {
              <udx-menu-item
                [value]="option.value"
                [label]="option.label"
                [leadingIcon]="option.leadingIcon"
                [trailingIcon]="option.trailingIcon"
                [disabled]="option.disabled ?? false"
                [selected]="option === selectedOption()"
                (selectedChange)="valueState.set(option.value)"
              />
            }
          </udx-menu>
        </div>
      }
    </div>
  `,
})
export class Select implements OnInit {
  readonly label = input.required<string>();
  readonly options = input.required<SelectProps['options']>();
  readonly variant = input<NonNullable<SelectProps['variant']>>('filled');
  readonly value = input<string | null>();
  readonly defaultValue = input<string | null>(null);
  readonly placeholder = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Requires an option to be selected before the form can submit. */
  readonly required = input(false, { transform: booleanAttribute });
  readonly name = input<string>();
  readonly id = input<string>();
  readonly autoComplete = input<string>();
  readonly leadingIcon = input<SelectProps['leadingIcon']>();
  readonly supportingText = input<string>();
  readonly errorText = input<string | null>();
  /** Id reference for text that describes the field, next to its supporting text. */
  readonly ariaDescribedBy = input<string | undefined>(undefined, {
    alias: 'aria-describedby',
  });
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<SelectInterface> | ClassNameComponent<SelectInterface>
  >();

  /** Emits each accepted change, with the value of the option that is now selected, and supports `[(value)]`. */
  readonly valueChange = output<string>();

  protected readonly openIcon = iArrowDropUp;
  protected readonly closedIcon = iArrowDropDown;

  private readonly generatedId = `select-${nextSelectId++}`;
  protected readonly resolvedId = computed(() => this.id() ?? this.generatedId);
  protected readonly labelId = computed(() => `${this.resolvedId()}-label`);
  protected readonly helperTextId = computed(
    () => `${this.resolvedId()}-helper`,
  );
  protected readonly helperText = computed(() =>
    this.errorText()?.length ? this.errorText() : this.supportingText(),
  );
  protected readonly describedBy = computed(
    () =>
      [this.helperText() && this.helperTextId(), this.ariaDescribedBy()]
        .filter(Boolean)
        .join(' ') || null,
  );

  protected readonly valueState = createControllableState<string | null>({
    value: this.value,
    defaultValue: this.defaultValue,
    // A change always selects an option: `null` only comes from the owner.
    onChange: (next) => {
      if (next !== null) this.valueChange.emit(next);
    },
    componentName: 'Select',
    stateName: 'value',
  });
  protected readonly selectedOption = computed(() =>
    findSelectedOption(this.options(), this.valueState.value()),
  );

  private readonly isListOpen = signal(false);
  protected readonly isOpen = computed(
    () => this.isListOpen() && !this.disabled(),
  );
  /** Open, or closed with the exit of the list still playing. */
  private readonly isPresent = linkedSignal<boolean, boolean>({
    source: this.isOpen,
    computation: (open, previous) => open || (previous?.value ?? false),
  });
  protected readonly isRendered = this.isPresent.asReadonly();
  protected readonly hasFocus = signal(false);
  private readonly isFocused = computed(
    () => (this.hasFocus() || this.isOpen()) && !this.disabled(),
  );
  private readonly isFloating = computed(() =>
    resolveTextFieldFloating({
      isFocused: this.isFocused(),
      hasValue: this.selectedOption() !== undefined,
      type: 'select',
      isMenuOpen: this.isOpen(),
    }),
  );
  /** The notch of the outlined variant opens with the label, as a TextField's does. */
  private readonly isNotched = computed(
    () => this.isFloating() && this.variant() === 'outlined',
  );
  protected readonly styles = createStyle(selectStyle, () => ({
    label: this.label(),
    options: this.options(),
    variant: this.variant(),
    value: this.value(),
    defaultValue: this.defaultValue(),
    placeholder: this.placeholder(),
    disabled: this.disabled(),
    required: this.required(),
    name: this.name(),
    id: this.resolvedId(),
    autoComplete: this.autoComplete(),
    leadingIcon: this.leadingIcon(),
    supportingText: this.supportingText(),
    errorText: this.errorText(),
    isOpen: this.isOpen(),
    isFocused: this.isFocused(),
    hasValue: this.selectedOption() !== undefined,
    isFloating: this.isFloating(),
    className: mergeClassNames<SelectInterface>(
      'select',
      this.classes(),
      this.hostClass(),
    ),
  }));

  private readonly content =
    viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly trigger =
    viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly nativeSelect =
    viewChild.required<ElementRef<HTMLSelectElement>>('nativeSelect');
  private readonly legend =
    viewChild.required<ElementRef<HTMLLegendElement>>('legend');
  private readonly popup = viewChild<ElementRef<HTMLElement>>('popup');
  private controller: SelectController | undefined;
  private labelController: TextFieldLabelController | undefined;
  private drawnNotch: boolean | undefined;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const controller = createSelectController({
        field: this.content().nativeElement,
        trigger: this.trigger().nativeElement,
        control: this.nativeSelect().nativeElement,
        isOpen: () => untracked(this.isOpen),
        onOpenChange: (open) => this.isListOpen.set(open),
      });
      this.controller = controller;
      onCleanup(() => {
        controller.destroy();
        this.controller = undefined;
      });
    });

    afterRenderEffect((onCleanup) => {
      const popup = this.popup()?.nativeElement;
      if (!popup) return;
      const disconnect = this.controller?.connectPopup(popup, () =>
        this.isPresent.set(false),
      );
      onCleanup(() => disconnect?.());
    });

    afterRenderEffect(() => {
      const isOpen = this.isOpen();
      // An open list is rendered before it opens.
      if (isOpen && !this.popup()) return;
      this.controller?.setOpen(isOpen);
    });

    afterRenderEffect((onCleanup) => {
      const root = this.legend().nativeElement;
      // Untracked: the controller reads the notch as it is created, and that read must not create it again on every change.
      const controller = untracked(() => {
        this.drawnNotch = this.isNotched();
        return createTextFieldLabelController({
          root,
          notched: () => untracked(this.isNotched),
        });
      });
      this.labelController = controller;
      onCleanup(() => {
        controller.destroy();
        this.labelController = undefined;
      });
    });

    afterRenderEffect(() => {
      const isNotched = this.isNotched();
      if (this.drawnNotch === isNotched) return;
      this.drawnNotch = isNotched;
      this.labelController?.update();
    });
  }

  ngOnInit(): void {
    this.valueState.initialize();
  }

  protected toggle(): void {
    if (!this.disabled()) this.isListOpen.update((open) => !open);
  }

  protected handleFocusOut(event: FocusEvent): void {
    const root = event.currentTarget as HTMLElement;
    if (!root.contains(event.relatedTarget as Node | null)) {
      this.hasFocus.set(false);
    }
  }

  protected handleNativeChange(): void {
    const native = this.nativeSelect().nativeElement;
    this.valueState.set(native.value);
    // An owner that refuses the change keeps its value on the form control too.
    native.value = this.selectedOption()?.value ?? '';
  }
}

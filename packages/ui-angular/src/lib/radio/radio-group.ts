import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  forwardRef,
  input,
  output,
  viewChild,
  type OnInit,
} from '@angular/core';
import {
  getRadioGroupChangeTransition,
  mergeClassNames,
  radioGroupStyle,
  type ClassNameComponent,
  type ElementClasses,
  type RadioGroupInterface,
} from '@udixio/core';
import { syncRadioGroup } from '@udixio/core/dom';
import { createControllableState } from '../utils/create-controllable-state';
import { createStyle } from '../utils/create-style';
import { RADIO_GROUP_CONTEXT } from './radio-group-context';

let nextRadioGroupId = 0;

/**
 * Radio groups hold the options of one choice, and the value that is selected among them.
 *
 * @status beta
 * @category Selection
 * @devx
 * - `value` is controlled and supports `[(value)]`; `defaultValue` initializes uncontrolled use. `null` selects nothing.
 * - `name` is generated when omitted; pass one to submit the value with a form.
 * - The options stack in a column; pass `class="flex-row"` to lay them out in a row.
 * @a11y
 * - Exposes `role="radiogroup"`; name it with `aria-labelledby` or `aria-label`.
 * - The group is one stop of the tab order, and the arrow keys move the selection among its options: the browser provides both.
 * - `required` and `invalid` are announced with the group.
 * @limitations
 * - A selected option cannot be cleared by the person; offer an explicit "None" option when the choice is optional.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-radio-group',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: RADIO_GROUP_CONTEXT,
      useExisting: forwardRef(() => RadioGroup),
    },
  ],
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    <div
      #root
      role="radiogroup"
      [class]="styles()['radioGroup']"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-labelledby]="ariaLabelledBy()"
      [attr.aria-describedby]="ariaDescribedBy()"
      [attr.aria-disabled]="disabled() || null"
      [attr.aria-invalid]="invalid() || null"
      [attr.aria-required]="required() || null"
    >
      <ng-content />
    </div>
  `,
})
export class RadioGroup implements OnInit {
  readonly value = input<string | null>();
  readonly defaultValue = input<string | null>(null);
  readonly name = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Requires an option to be selected before the form can submit. */
  readonly required = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Accessible name of the group when no visible label is available. */
  readonly ariaLabel = input<string | undefined>(undefined, {
    alias: 'aria-label',
  });
  /** Id reference for the visible label of the group. */
  readonly ariaLabelledBy = input<string | undefined>(undefined, {
    alias: 'aria-labelledby',
  });
  /** Id reference for text that describes validation or usage. */
  readonly ariaDescribedBy = input<string | undefined>(undefined, {
    alias: 'aria-describedby',
  });
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    | ElementClasses<RadioGroupInterface>
    | ClassNameComponent<RadioGroupInterface>
  >();

  /** Emits each accepted change, with the value of the option that is now selected, and supports `[(value)]`. */
  readonly valueChange = output<string>();

  private readonly generatedName = `radio-group-${nextRadioGroupId++}`;
  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly valueState = createControllableState<string | null>({
    value: this.value,
    defaultValue: this.defaultValue,
    // An option is always selected by a change: `null` only comes from the owner.
    onChange: (next) => {
      if (next !== null) this.valueChange.emit(next);
    },
    componentName: 'RadioGroup',
    stateName: 'value',
  });

  readonly selectedValue = this.valueState.value;
  readonly resolvedName = computed(() => this.name() ?? this.generatedName);
  protected readonly styles = createStyle(radioGroupStyle, () => ({
    value: this.value(),
    defaultValue: this.defaultValue(),
    name: this.resolvedName(),
    disabled: this.disabled(),
    required: this.required(),
    invalid: this.invalid(),
    selectedValue: this.selectedValue(),
    className: mergeClassNames<RadioGroupInterface>(
      'radioGroup',
      this.classes(),
      this.hostClass(),
    ),
  }));

  ngOnInit(): void {
    this.valueState.initialize();
  }

  /** Called by the options of the group. */
  select(value: string): void {
    const transition = getRadioGroupChangeTransition({
      disabled: this.disabled(),
      selectedValue: this.selectedValue(),
      value,
    });
    if (!transition.blocked) this.valueState.set(transition.nextValue);
    syncRadioGroup(this.root().nativeElement, this.selectedValue());
  }
}

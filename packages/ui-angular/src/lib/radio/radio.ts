import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  mergeClassNames,
  radioStyle,
  type ClassNameComponent,
  type ElementClasses,
  type RadioInterface,
} from '@udixio/core';
import { StateLayer } from '../state-layer/state-layer';
import { createStyle } from '../utils/create-style';
import {
  RADIO_GROUP_CONTEXT,
  type RadioGroupContext,
} from './radio-group-context';

let nextRadioId = 0;

function injectRadioGroup(): RadioGroupContext {
  const group = inject(RADIO_GROUP_CONTEXT, { optional: true });
  if (!group) {
    throw new Error(
      'Udixio UI: <udx-radio> must be rendered inside a <udx-radio-group>, which holds the selected value.',
    );
  }
  return group;
}

/**
 * Radio buttons let people select one option from a set.
 *
 * @status beta
 * @category Selection
 * @parent radio-group
 * @devx
 * - Must be rendered inside a `udx-radio-group`, which owns the selected value, the name and the required and invalid states.
 * - `value` is what the group takes, and what the form submits, once the option is selected.
 * @a11y
 * - Renders a native radio button with standard keyboard and form behavior, and a 48px target around the 20px drawing.
 * @limitations
 * - Associate a visible `<label for>` with `id`, or provide `aria-label`; this component does not render label text.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-radio',
  standalone: true,
  imports: [StateLayer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The id belongs to the native input: a label finds the first element that has it.
  host: {
    class: '[&:not([hidden])]:contents',
    'data-motion-box': 'child',
    '[attr.id]': 'null',
  },
  template: `
    <div [class]="styles()['radio']">
      <udx-state-layer
        [class]="styles()['stateLayer']"
        [colorName]="isChecked() ? 'primary' : 'on-surface'"
        stateClassName="state-ripple-group-[radio]"
      />
      <input
        type="radio"
        [class]="styles()['input']"
        [id]="resolvedId()"
        [name]="group.resolvedName()"
        [value]="value()"
        [checked]="isChecked()"
        [disabled]="isDisabled()"
        [required]="group.required()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-describedby]="ariaDescribedBy()"
        (change)="group.select(value())"
        (focus)="isFocused.set(true)"
        (blur)="isFocused.set(false)"
      />
      <span aria-hidden="true" [class]="styles()['outline']"></span>
      <!-- Always rendered: the style shows it while the native input is checked. -->
      <span aria-hidden="true" [class]="styles()['dot']"></span>
    </div>
  `,
})
export class Radio {
  readonly value = input.required<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly id = input<string>();
  /** Accessible-name override when no visible label is available. */
  readonly ariaLabel = input<string | undefined>(undefined, {
    alias: 'aria-label',
  });
  /** Id reference for text that describes the option. */
  readonly ariaDescribedBy = input<string | undefined>(undefined, {
    alias: 'aria-describedby',
  });
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<RadioInterface> | ClassNameComponent<RadioInterface>
  >();

  protected readonly group = injectRadioGroup();
  private readonly generatedId = `radio-${nextRadioId++}`;

  protected readonly resolvedId = computed(() => this.id() ?? this.generatedId);
  protected readonly isChecked = computed(
    () => this.group.selectedValue() === this.value(),
  );
  protected readonly isDisabled = computed(
    () => this.disabled() || this.group.disabled(),
  );
  protected readonly isFocused = signal(false);
  protected readonly styles = createStyle(radioStyle, () => ({
    value: this.value(),
    disabled: this.disabled(),
    id: this.resolvedId(),
    isChecked: this.isChecked(),
    isFocused: this.isFocused(),
    isDisabled: this.isDisabled(),
    isInvalid: this.group.invalid(),
    className: mergeClassNames<RadioInterface>(
      'radio',
      this.classes(),
      this.hostClass(),
    ),
  }));
}

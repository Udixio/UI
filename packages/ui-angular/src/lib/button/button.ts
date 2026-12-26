import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  type InputSignal,
  type OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  type ButtonInterface,
  type ButtonAdditionalProps,
  type ButtonProps,
  buttonStyle,
  type ClassNameComponent,
  type ElementClasses,
  getButtonPressTransition,
  getButtonProgressColor,
  getButtonShapeMotion,
  getButtonStateColor,
  mergeClassNames,
  resolveButtonIconPosition,
} from '@udixio/core';
import { createControllableState } from '../utils/create-controllable-state';
import { createStyle } from '../utils/create-style';
import { Icon } from '../icon/icon';
import { StateLayer } from '../state-layer/state-layer';
import { ButtonLoadingIndicator } from './button-loading-indicator';

const optionalBooleanAttribute = (value: unknown): boolean | undefined =>
  value === undefined ? undefined : booleanAttribute(value);

/**
 * Buttons prompt most actions in a UI.
 *
 * @status stable
 * @category Action
 * @devx
 * - Requires the `label` input or projected visible content.
 * - Projected non-text content requires an explicit `aria-label`.
 * - `pressed` is controlled; `defaultPressed` initializes uncontrolled usage.
 * - `toggleable` enables `aria-pressed` and the `pressedChange` output on action buttons.
 * - `type` defaults to `'button'` to prevent accidental form submissions.
 * @a11y
 * - Uses native button/link semantics and preserves its accessible name while loading.
 * - A loading button blocks its action with `aria-disabled`, not `disabled`: it stays a tab stop and keeps the focus.
 * - Provides a 48px touch target and a visible `:focus-visible` outline.
 * @limitations
 * - When `href` is set with `disabled`, the link is made inert with `aria-disabled` and removed from the tab order.
 * - Navigation links ignore toggle state; use `aria-current` for the current destination.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-button',
  standalone: true,
  imports: [NgTemplateOutlet, Icon, StateLayer, ButtonLoadingIndicator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    <ng-template #content>
      @if (resolvedIconPosition() === 'start' && icon(); as leadingIcon) {
        <udx-icon [icon]="leadingIcon" [class]="styles()['icon']" />
      }
      @if (resolvedLoading()) {
        <span
          aria-hidden="true"
          class="!absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <udx-button-loading-indicator [color]="progressColor()" />
        </span>
      }
      <span #labelContent [class]="styles()['label']">
        <ng-content>{{ label() }}</ng-content>
      </span>
      @if (resolvedIconPosition() === 'end' && icon(); as trailingIcon) {
        <udx-icon [icon]="trailingIcon" [class]="styles()['icon']" />
      }
    </ng-template>

    @if (href() !== undefined) {
      <a
        [hidden]="!hasVisibleLabel()"
        [class]="styles()['button']"
        [attr.href]="interactionBlocked() ? null : href()"
        [attr.aria-disabled]="interactionBlocked() || null"
        [attr.aria-hidden]="!hasVisibleLabel() || null"
        [attr.aria-pressed]="isToggleButton() ? isPressed() : null"
        [attr.aria-busy]="resolvedLoading() || null"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-describedby]="ariaDescribedBy()"
        [attr.aria-expanded]="ariaExpanded() ?? null"
        [attr.aria-controls]="ariaControls()"
        [attr.aria-current]="ariaCurrent()"
        [attr.tabindex]="interactionBlocked() ? -1 : tabIndex()"
        [attr.role]="interactionBlocked() ? 'link' : null"
        [attr.target]="target()"
        [attr.rel]="rel()"
        (click)="handleClick($event)"
      >
        <span [class]="styles()['touchTarget']"></span>
        <udx-state-layer
          [class]="styles()['stateLayer']"
          [colorName]="resolvedStateColor()"
          [shapeMotion]="shapeMotion()"
          stateClassName="state-ripple-group-[button]"
        />
        <ng-container [ngTemplateOutlet]="content" />
      </a>
    } @else {
      <button
        [hidden]="!hasVisibleLabel()"
        [class]="styles()['button']"
        [attr.type]="type()"
        [disabled]="disabled() || !hasVisibleLabel()"
        [attr.aria-disabled]="resolvedLoading() || null"
        [attr.aria-hidden]="!hasVisibleLabel() || null"
        [attr.aria-pressed]="isToggleButton() ? isPressed() : null"
        [attr.aria-busy]="resolvedLoading() || null"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-describedby]="ariaDescribedBy()"
        [attr.aria-expanded]="ariaExpanded() ?? null"
        [attr.aria-controls]="ariaControls()"
        [attr.tabindex]="tabIndex()"
        (click)="handleClick($event)"
      >
        <span [class]="styles()['touchTarget']"></span>
        <udx-state-layer
          [class]="styles()['stateLayer']"
          [colorName]="resolvedStateColor()"
          [shapeMotion]="shapeMotion()"
          stateClassName="state-ripple-group-[button]"
        />
        <ng-container [ngTemplateOutlet]="content" />
      </button>
    }
  `,
})
export class Button implements OnInit {
  readonly type = input<NonNullable<ButtonProps['type']>>('button');
  readonly variant = input<ButtonProps['variant']>('filled');
  readonly size = input<ButtonProps['size']>('medium');
  readonly icon = input<ButtonProps['icon']>();
  readonly iconPosition = input<ButtonProps['iconPosition']>('start');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly edgeAligned = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly shape = input<ButtonProps['shape']>('rounded');
  readonly shapeFeedback =
    input<NonNullable<ButtonProps['shapeFeedback']>>('morph');
  readonly motion: InputSignal<ButtonProps['motion']> =
    input<ButtonProps['motion']>();
  readonly toggleable = input(false, { transform: booleanAttribute });
  readonly pressed = input<boolean | undefined, unknown>(undefined, {
    transform: optionalBooleanAttribute,
  });
  readonly defaultPressed = input(false, { transform: booleanAttribute });

  /** Visible text fallback when no content is projected. */
  readonly label = input<string>('');

  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<ButtonInterface> | ClassNameComponent<ButtonInterface>
  >();

  /** Additional Button options; these take precedence over matching individual inputs. */
  readonly options = input<ButtonAdditionalProps>({});

  readonly stateColor = input<ButtonProps['stateColor']>();

  /** Navigation URL. When defined, the component renders a native link. */
  readonly href = input<string>();

  /** Native link browsing-context target. */
  readonly target = input<string>();

  /** Native link relationship tokens. */
  readonly rel = input<string>();

  /** Tab order override applied to the inner interactive element. */
  readonly tabIndex = input<number>();

  /** Accessible-name override for projected or icon-only content. */
  readonly ariaLabel = input<string | undefined>(undefined, {
    alias: 'aria-label',
  });

  /** Id reference for elements that describe the button. */
  readonly ariaDescribedBy = input<string | undefined>(undefined, {
    alias: 'aria-describedby',
  });

  /** Current-item state for navigation links. */
  readonly ariaCurrent = input<
    boolean | 'page' | 'step' | 'location' | 'date' | 'time' | undefined
  >(undefined, { alias: 'aria-current' });

  /** Whether the element this button controls is shown (disclosure, menu). */
  readonly ariaExpanded = input<boolean | undefined>(undefined, {
    alias: 'aria-expanded',
  });

  /** Id reference of the element this button controls. */
  readonly ariaControls = input<string | undefined>(undefined, {
    alias: 'aria-controls',
  });

  /** Emits a requested pressed-state transition and supports `[(pressed)]`. */
  readonly pressedChange = output<boolean>();

  private readonly labelContent =
    viewChild<ElementRef<HTMLElement>>('labelContent');
  private readonly hasProjectedContent = signal(false);

  constructor() {
    effect((onCleanup) => {
      const labelContent = this.labelContent()?.nativeElement;
      if (!labelContent) {
        this.hasProjectedContent.set(false);
        return;
      }

      const updateProjectedContent = () => {
        this.hasProjectedContent.set(
          Array.from(labelContent.childNodes).some(
            (node) =>
              node.nodeType === 1 ||
              (node.nodeType === 3 && (node.textContent ?? '').trim() !== ''),
          ),
        );
      };
      updateProjectedContent();

      if (typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver(updateProjectedContent);
        observer.observe(labelContent, {
          childList: true,
          characterData: true,
          subtree: true,
        });
        onCleanup(() => observer.disconnect());
      }
    });
  }

  private readonly pressedState = createControllableState({
    value: this.pressed,
    defaultValue: this.defaultPressed,
    onChange: (pressed) => this.pressedChange.emit(pressed),
    componentName: 'Button',
    stateName: 'pressed',
  });

  protected readonly isPressed = this.pressedState.value;
  protected readonly hasVisibleLabel = computed(
    () => this.label() !== '' || this.hasProjectedContent(),
  );
  protected readonly resolvedIconPosition = computed(() =>
    resolveButtonIconPosition(this.iconPosition()),
  );
  protected readonly isToggleButton = computed(
    () => this.toggleable() && this.href() === undefined,
  );
  protected readonly resolvedLoading = computed(
    () => this.options().loading ?? this.loading(),
  );
  protected readonly resolvedEdgeAligned = computed(
    () => this.options().edgeAligned ?? this.edgeAligned(),
  );
  protected readonly resolvedMotion = computed(
    () => this.options().motion ?? this.motion(),
  );
  protected readonly interactionBlocked = computed(
    () => this.disabled() || this.resolvedLoading() || !this.hasVisibleLabel(),
  );
  protected readonly resolvedStateColor = computed(
    () =>
      this.options().stateColor ??
      this.stateColor() ??
      getButtonStateColor({
        variant: this.variant(),
        toggleable: this.isToggleButton(),
        isPressed: this.isToggleButton() && this.isPressed(),
      }),
  );
  protected readonly progressColor = computed(() =>
    getButtonProgressColor({
      variant: this.variant(),
      disabled: this.disabled(),
      toggleable: this.isToggleButton(),
      isPressed: this.isToggleButton() && this.isPressed(),
    }),
  );
  protected readonly shapeMotion = computed(() =>
    getButtonShapeMotion({
      size: this.size(),
      shape: this.shape(),
      shapeFeedback: this.shapeFeedback(),
      isPressed: this.isToggleButton() && this.isPressed(),
      disabled: this.disabled() || this.resolvedLoading(),
      motion: this.resolvedMotion(),
    }),
  );

  protected readonly styles = createStyle(buttonStyle, () => ({
    type: this.type(),
    variant: this.variant(),
    size: this.size(),
    icon: this.icon(),
    iconPosition: this.iconPosition(),
    disabled: this.disabled(),
    edgeAligned: this.resolvedEdgeAligned(),
    loading: this.resolvedLoading(),
    shape: this.shape(),
    shapeFeedback: this.shapeFeedback(),
    stateColor: this.resolvedStateColor(),
    motion: this.resolvedMotion(),
    toggleable: this.isToggleButton(),
    pressed: this.pressed(),
    defaultPressed: this.defaultPressed(),
    label: this.label(),
    isPressed: this.isToggleButton() && this.isPressed(),
    className: mergeClassNames<ButtonInterface>(
      'button',
      this.classes(),
      this.hostClass(),
    ),
  }));

  ngOnInit(): void {
    this.pressedState.initialize();
  }

  protected handleClick(event: Event): void {
    const interaction = getButtonPressTransition({
      disabled: this.disabled(),
      loading: this.resolvedLoading(),
      toggleable: this.isToggleButton(),
      isPressed: this.isToggleButton() && this.isPressed(),
    });

    if (interaction.blocked) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (interaction.nextPressed === undefined) {
      return;
    }

    this.pressedState.set(interaction.nextPressed);
  }
}

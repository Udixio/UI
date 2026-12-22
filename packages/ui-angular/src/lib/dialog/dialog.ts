import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  type InputSignal,
  type OnDestroy,
  type OnInit,
} from '@angular/core';
import {
  dialogStyle,
  mergeClassNames,
  resolveDialogCloseLabel,
  type ClassNameComponent,
  type DialogInterface,
  type DialogProps,
  type ElementClasses,
} from '@udixio/core';
import {
  createDialogTransitionController,
  createModalController,
  type DialogTransitionController,
} from '@udixio/core/dom';
import { iClose } from '@udixio/icons-rounded-400/close';
import { Icon } from '../icon/icon';
import { IconButton } from '../icon-button/icon-button';
import { injectLocale } from '../locale/locale';
import { createControllableState } from '../utils/create-controllable-state';
import { createStyle } from '../utils/create-style';
import { DialogActions } from './dialog-actions';

const optionalBooleanAttribute = (value: unknown): boolean | undefined =>
  value === undefined ? undefined : booleanAttribute(value);

let nextDialogId = 0;

/**
 * Dialogs interrupt people with a decision, a message or a short task, above the rest of the page.
 *
 * @status beta
 * @category Communication
 * @devx
 * - `open` is controlled and supports `[(open)]`; `defaultOpen` initializes uncontrolled use.
 * - `udxDialogActions` marks the buttons of the dialog: on each one, or on an `ng-container` around them. Write them as
 *   `<udx-button variant="text" size="small">`, the size Material 3 gives them. Each button closes the dialog itself, by
 *   setting `open` to `false`.
 * - It moves to `document.body`, or to `container`, while it is open and until its exit has played: nothing is rendered on
 *   the server, nor while it is closed.
 * - `motion` picks the timing of the surface's travel; it is read as the dialog opens.
 * @a11y
 * - Exposes `role="dialog"` (or `alertdialog`) and `aria-modal`, named by `title` and described by `supportingText`.
 * - Every other child of the portal target is inert and the page does not scroll while it is open. The focus moves to the
 *   element with the `autofocus` attribute, else to the first focusable one, and returns to the element that had it as the
 *   dialog closes.
 * - Escape and a press on the scrim close it, unless `dismissible` is `false`.
 * - It opens and closes at once under reduced motion.
 * @limitations
 * - `title` is plain text; put richer content in the default slot.
 * - `icon` is ignored by the full-screen variant, and `closeIcon` and `closeLabel` by the basic one.
 * - Angular creates projected components even while the dialog is closed; wrap a costly one in `@if` with the open state.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-dialog',
  standalone: true,
  imports: [Icon, IconButton, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The surface moves to a portal and plays its own motion: the host has no box to give, so a motion on it binds nothing.
  // The native attributes that share a name with an input belong to the surface.
  host: {
    class: '[&:not([hidden])]:contents',
    'data-motion-box': 'none',
    '[attr.role]': 'null',
    '[attr.title]': 'null',
  },
  template: `
    @if (isRendered()) {
      <div
        #viewport
        [class]="styles()['viewport']"
        [attr.inert]="isOpen() ? null : ''"
      >
        <div
          #overlay
          aria-hidden="true"
          [class]="styles()['overlay']"
          (click)="dismiss()"
        ></div>
        <div
          #surface
          [class]="styles()['dialog']"
          [attr.role]="role()"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          [attr.aria-describedby]="describedBy()"
        >
          <div [class]="styles()['header']">
            @if (isFullScreen()) {
              <udx-icon-button
                size="small"
                [label]="resolvedCloseLabel()"
                [icon]="closeIcon()"
                [class]="styles()['closeButton']"
                (click)="close()"
              />
            } @else if (icon()) {
              <udx-icon [icon]="icon()!" [class]="styles()['icon']" />
            }
            <h2 [id]="titleId" [class]="styles()['title']">{{ title() }}</h2>
            @if (isFullScreen()) {
              <ng-container [ngTemplateOutlet]="actions" />
            }
          </div>
          <div [class]="styles()['content']">
            @if (supportingText()) {
              <p [id]="supportingTextId" [class]="styles()['supportingText']">
                {{ supportingText() }}
              </p>
            }
            <ng-content />
          </div>
          @if (!isFullScreen()) {
            <ng-container [ngTemplateOutlet]="actions" />
          }
        </div>
      </div>
    }
    <ng-template #actions>
      @if (hasActions()) {
        <div [class]="styles()['actions']">
          <ng-content select="[udxDialogActions]" />
        </div>
      }
    </ng-template>
  `,
})
export class Dialog implements OnInit, OnDestroy {
  readonly variant = input<NonNullable<DialogProps['variant']>>('basic');
  readonly title = input.required<string>();
  readonly supportingText = input<DialogProps['supportingText']>();
  readonly icon = input<DialogProps['icon']>();
  readonly open = input<boolean | undefined, unknown>(undefined, {
    transform: optionalBooleanAttribute,
  });
  readonly defaultOpen = input(false, { transform: booleanAttribute });
  readonly dismissible = input(true, { transform: booleanAttribute });
  readonly role = input<NonNullable<DialogProps['role']>>('dialog');
  readonly closeIcon = input<NonNullable<DialogProps['closeIcon']>>(iClose);
  /** Accessible name (and tooltip) of the close button of the full-screen variant. Defaults to the `dialog` message of the locale provider. */
  readonly closeLabel = input<DialogProps['closeLabel']>();
  /** The motion of the surface's travel, shared by every framework; the opacity and the scrim fade on their own effects spring. */
  readonly motion: InputSignal<DialogProps['motion']> =
    input<DialogProps['motion']>();
  /** Portal target. Defaults to `document.body`. */
  readonly container = input<Element | null | undefined>(undefined);
  /** Id reference for text that describes the dialog, next to its supporting text. */
  readonly ariaDescribedBy = input<string | undefined>(undefined, {
    alias: 'aria-describedby',
  });
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<DialogInterface> | ClassNameComponent<DialogInterface>
  >();

  /** Emits an accepted open-state request and supports `[(open)]`. */
  readonly openChange = output<boolean>();

  private readonly openState = createControllableState({
    value: this.open,
    defaultValue: this.defaultOpen,
    onChange: (open) => this.openChange.emit(open),
    componentName: 'Dialog',
    stateName: 'open',
  });

  protected readonly isOpen = this.openState.value;
  protected readonly isFullScreen = computed(
    () => this.variant() === 'full-screen',
  );
  // The portal needs a DOM: the first render matches the server, which renders nothing.
  private readonly isMounted = signal(false);
  private readonly isShown = computed(() => this.isMounted() && this.isOpen());
  /** Shown, or closed with its exit still playing. */
  private readonly isPresent = linkedSignal<boolean, boolean>({
    source: this.isShown,
    computation: (shown, previous) => shown || (previous?.value ?? false),
  });
  protected readonly isRendered = this.isPresent.asReadonly();

  private readonly id = `dialog-${nextDialogId++}`;
  protected readonly titleId = `${this.id}-title`;
  protected readonly supportingTextId = `${this.id}-supporting-text`;
  protected readonly describedBy = computed(
    () =>
      [this.supportingText() && this.supportingTextId, this.ariaDescribedBy()]
        .filter(Boolean)
        .join(' ') || null,
  );
  private readonly locale = injectLocale();
  protected readonly resolvedCloseLabel = computed(() =>
    resolveDialogCloseLabel(
      { closeLabel: this.closeLabel(), title: this.title() },
      this.locale().messages,
    ),
  );
  private readonly actionButtons = contentChildren(DialogActions, {
    descendants: true,
  });
  protected readonly hasActions = computed(
    () => this.actionButtons().length > 0,
  );
  protected readonly styles = createStyle(dialogStyle, () => ({
    variant: this.variant(),
    title: this.title(),
    supportingText: this.supportingText(),
    icon: this.icon(),
    open: this.open(),
    defaultOpen: this.defaultOpen(),
    dismissible: this.dismissible(),
    role: this.role(),
    closeIcon: this.closeIcon(),
    closeLabel: this.closeLabel(),
    motion: this.motion(),
    isOpen: this.isOpen(),
    hasActions: this.hasActions(),
    className: mergeClassNames<DialogInterface>(
      'dialog',
      this.classes(),
      this.hostClass(),
    ),
  }));

  private readonly document = inject(DOCUMENT);
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly overlay = viewChild<ElementRef<HTMLElement>>('overlay');
  private readonly surface = viewChild<ElementRef<HTMLElement>>('surface');
  private readonly portalTarget = computed(
    () => this.container() ?? this.document.body,
  );
  private transition: DialogTransitionController | undefined;
  private returnFocus: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => this.isMounted.set(true));

    // Read before the dialog is rendered: its content may take the focus as it mounts.
    effect(() => {
      if (this.isShown()) {
        this.returnFocus = this.document.activeElement as HTMLElement | null;
      }
    });

    afterRenderEffect(() => {
      const viewport = this.viewport()?.nativeElement;
      if (viewport) this.portalTarget().append(viewport);
    });

    afterRenderEffect((onCleanup) => {
      const surface = this.surface()?.nativeElement;
      const overlay = this.overlay()?.nativeElement;
      if (!surface || !overlay) return;
      // Read as the dialog opens: a new timing or variant does not play the entrance of an open dialog again.
      const transition = untracked(() =>
        createDialogTransitionController({
          surface,
          overlay,
          variant: this.variant(),
          timing: this.motion()?.timing,
          onExited: () => this.isPresent.set(false),
        }),
      );
      this.transition = transition;
      onCleanup(() => {
        transition.destroy();
        this.transition = undefined;
      });
    });

    afterRenderEffect((onCleanup) => {
      const surface = this.surface()?.nativeElement;
      if (!this.isShown() || !surface) return;
      const modal = createModalController({
        surface,
        overlay: this.overlay()?.nativeElement,
        container: this.portalTarget(),
        returnFocus: this.returnFocus,
        onEscape: () => this.dismiss(),
      });
      onCleanup(() => modal.destroy());
    });

    // After the modal behaviour: the focus has left a closing dialog before its exit starts.
    afterRenderEffect(() => {
      const isOpen = this.isOpen();
      this.transition?.setOpen(isOpen);
    });
  }

  ngOnInit(): void {
    this.openState.initialize();
  }

  ngOnDestroy(): void {
    this.viewport()?.nativeElement.remove();
  }

  /** Asks the dialog to close, from outside its content. */
  protected dismiss(): void {
    if (this.dismissible()) this.close();
  }

  protected close(): void {
    this.openState.set(false);
  }
}

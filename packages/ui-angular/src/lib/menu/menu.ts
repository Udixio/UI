import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  menuStyle,
  type ClassNameComponent,
  type ElementClasses,
  mergeClassNames,
  type MenuInterface,
  type MenuProps,
} from '@udixio/core';
import { createMenuController } from '@udixio/core/dom';
import { createStyle } from '../utils/create-style';
import { MENU_CONTENT_HOST, MENU_CONTEXT } from './menu-context';
import { MenuGroup } from './menu-group';

/**
 * Displays commands or selectable options on a temporary surface.
 * @status beta
 * @category Selection
 * @devx Use `purpose="actions"` for commands and `purpose="selection"` for options. Set `initialFocus` for popup usage. When using groups, project each related MenuHeadline inside its MenuGroup. Menu has no open state: MenuSubmenu and ContextMenu animate their surface with `createMenuTransitionController` from `@udixio/core/dom`, which a custom popup can use too.
 * @a11y Implements wrapping Arrow Up/Down, Home, End, and type-ahead focus navigation. Provide `accessibleLabel` unless the menu is labelled externally.
 * @limitations
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: MENU_CONTEXT, useExisting: forwardRef(() => Menu) }],
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    <div
      #root
      [class]="styles()['menu']"
      [attr.role]="purpose() === 'selection' ? 'listbox' : 'menu'"
      [attr.aria-label]="accessibleLabel() || null"
    >
      <ng-content />
    </div>
  `,
})
export class Menu {
  readonly variant = input<MenuProps['variant']>('standard');
  readonly purpose = input<MenuProps['purpose']>('actions');
  readonly accessibleLabel = input<string>();
  readonly initialFocus = input<MenuProps['initialFocus']>('none');
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<MenuInterface> | ClassNameComponent<MenuInterface>
  >();

  private readonly root = viewChild<ElementRef<HTMLElement>>('root');
  private readonly groups = contentChildren(MenuGroup, {
    descendants: true,
  });
  private readonly contentHost = inject(MENU_CONTENT_HOST, {
    host: true,
    optional: true,
  });
  private readonly hasGroups = computed(
    () =>
      this.groups().some((group) => group.belongsTo(this)) ||
      (this.contentHost?.hasGroups() ?? false),
  );
  protected readonly styles = createStyle(menuStyle, () => ({
    variant: this.variant(),
    purpose: this.purpose(),
    accessibleLabel: this.accessibleLabel(),
    initialFocus: this.initialFocus(),
    hasGroups: this.hasGroups(),
    className: mergeClassNames<MenuInterface>(
      'menu',
      this.classes(),
      this.hostClass(),
    ),
  }));

  constructor() {
    afterRenderEffect((onCleanup) => {
      const root = this.root()?.nativeElement;
      if (!root) return;
      const controller = createMenuController(root, {
        initialFocus: this.initialFocus(),
      });
      onCleanup(() => controller.destroy());
    });
  }
}

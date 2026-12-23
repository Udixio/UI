import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  afterRenderEffect,
  contentChildren,
  forwardRef,
  input,
  output,
  untracked,
  viewChild,
  type OnInit,
} from '@angular/core';
import {
  getNextNavigationRailExtended,
  navigationRailStyle,
  type ClassNameComponent,
  type ComponentMotion,
  type ElementClasses,
  mergeClassNames,
  type Icon,
  type NavigationRailInterface,
  type NavigationRailMenuState,
  type NavigationRailProps,
} from '@udixio/core';
import {
  createNavigationRailWidthController,
  getNavigationRailRestStyle,
  type NavigationRailWidthController,
} from '@udixio/core/dom';
import { iClose } from '@udixio/icons-rounded-400/close';
import { iMenu } from '@udixio/icons-rounded-400/menu';
import { IconButton } from '../icon-button/icon-button';
import { createControllableState } from '../utils/create-controllable-state';
import { injectLocale } from '../locale/locale';
import { createStyle } from '../utils/create-style';
import {
  NAVIGATION_RAIL_CONTEXT,
  type NavigationRailContext,
} from './navigation-rail-context';
import { NavigationRailItem } from './navigation-rail-item';
import { NavigationRailSection } from './navigation-rail-section';

/** Payload emitted when an item becomes the selected one. */
export interface NavigationRailItemSelectedEvent {
  index: number;
  label?: string;
  icon?: Icon;
}

/**
 * Navigation rails let people switch between UI views on mid-sized devices.
 * @status beta
 * @category Navigation
 * @devx
 * - Project `udx-navigation-rail-item`, `udx-navigation-rail-section`, and
 *   a `udx-fab` as children; the FAB is hoisted into the header.
 * - `footer` content is projected via `<div footer>`/an element with a
 *   `footer` attribute, pinned below the item list.
 * - Selection is index-based; use `selectedItem`/`selectedItemChange` for
 *   controlled usage, or `defaultSelectedItem` uncontrolled.
 * @a11y
 * - The menu toggle button exposes its open/closed label via `menu.opened`/
 *   `menu.closed`, and `aria-expanded`.
 * - Renders a `nav` landmark: name it with `aria-label` or `aria-labelledby`
 *   when the page has several. Every destination is a tab stop.
 * @limitations
 * - Angular's `selectedItem`/`selectedItemChange` follow this repository's
 *   output-naming convention; React instead exposes a raw
 *   `setSelectedItem` dispatcher (an intentional platform difference, not a
 *   parity gap).
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-navigation-rail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconButton],
  providers: [
    {
      provide: NAVIGATION_RAIL_CONTEXT,
      useExisting: forwardRef(() => NavigationRail),
    },
  ],
  // The name belongs to the landmark, not to the host.
  host: {
    class: '[&:not([hidden])]:contents',
    'data-motion-box': 'child',
    '[attr.aria-label]': 'null',
    '[attr.aria-labelledby]': 'null',
  },
  template: `
    <nav
      #rail
      [attr.aria-label]="ariaLabel()"
      [attr.aria-labelledby]="ariaLabelledBy()"
      [class]="styles()['navigationRail']"
      [style.min-width]="restBounds.minWidth"
      [style.max-width]="restBounds.maxWidth"
    >
      <div [class]="styles()['header']">
        <udx-icon-button
          [label]="isExtended() ? resolvedMenu().opened.label : resolvedMenu().closed.label"
          [icon]="isExtended() ? resolvedMenu().opened.icon : resolvedMenu().closed.icon"
          [class]="styles()['menuIcon']"
          [aria-expanded]="isExtended()"
          (click)="toggleExtended()"
        />
        <div class="mx-5 empty:hidden [&_.fab]:!shadow-none">
          <ng-content select="udx-fab" />
        </div>
      </div>

      <div [class]="styles()['segments']">
        <ng-content
          select="udx-navigation-rail-item, udx-navigation-rail-section"
        />
      </div>

      <div [class]="styles()['footer']">
        <ng-content select="[footer]" />
      </div>
    </nav>
  `,
})
export class NavigationRail implements OnInit, NavigationRailContext {
  readonly variant = input<NavigationRailProps['variant']>('standard');
  readonly alignment = input<NavigationRailProps['alignment']>('top');
  /** Icon and label of the menu toggle in each state. The default labels are the `navigationRail` messages. */
  readonly menu = input<{
    closed: NavigationRailMenuState;
    opened: NavigationRailMenuState;
  }>();
  /** Controlled extended state of the rail. */
  readonly extended = input<boolean>();
  /** Initial extended state when uncontrolled. */
  readonly defaultExtended = input(false);
  /** Controlled index of the selected item. */
  readonly selectedItem = input<number | null>();
  /** Initial selected index when uncontrolled. */
  readonly defaultSelectedItem = input<number | null>(null);
  /** The motion of the rail's width, which its items take for their labels; `spring.default.spatial` by default (expanding), the effects spring when it collapses. */
  readonly motion = input<ComponentMotion>();
  /** Accessible name of the `nav` landmark. */
  readonly ariaLabel = input<string | undefined>(undefined, {
    alias: 'aria-label',
  });
  /** Id of the element that names the `nav` landmark. */
  readonly ariaLabelledBy = input<string | undefined>(undefined, {
    alias: 'aria-labelledby',
  });
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<NavigationRailInterface> | ClassNameComponent<NavigationRailInterface>
  >();

  /** Emits each accepted extended-state request and supports `[(extended)]`. */
  readonly extendedChange = output<boolean>();
  /** Emits each accepted selection request and supports `[(selectedItem)]`. */
  readonly selectedItemChange = output<number | null>();
  /** Emits once whenever the resolved selection settles on a given item. */
  readonly itemSelected = output<NavigationRailItemSelectedEvent>();

  private readonly extendedState = createControllableState({
    value: this.extended,
    defaultValue: this.defaultExtended,
    onChange: (value) => this.extendedChange.emit(value),
    componentName: 'NavigationRail',
    stateName: 'extended',
  });
  readonly isExtended = this.extendedState.value;

  private readonly selectedItemState = createControllableState({
    value: this.selectedItem,
    defaultValue: this.defaultSelectedItem,
    onChange: (value) => this.selectedItemChange.emit(value),
    componentName: 'NavigationRail',
    stateName: 'selectedItem',
  });
  readonly selectedIndex = this.selectedItemState.value;

  private readonly items = contentChildren(NavigationRailItem);
  private readonly sections = contentChildren(NavigationRailSection);

  /** The bounds of the rail at rest, rendered for the first paint: the width controller owns them from the first change. */
  protected restBounds: { minWidth: string; maxWidth: string } =
    getNavigationRailRestStyle(false);
  private readonly rail = viewChild<ElementRef<HTMLElement>>('rail');
  private widthController?: NavigationRailWidthController;

  private readonly locale = injectLocale();
  protected readonly resolvedMenu = computed(() => {
    const messages = this.locale().messages.navigationRail;
    return (
      this.menu() ?? {
        closed: { icon: iMenu, label: messages.openMenu },
        opened: { icon: iClose, label: messages.closeMenu },
      }
    );
  });
  protected readonly styles = createStyle(navigationRailStyle, () => ({
    variant: this.variant(),
    alignment: this.alignment(),
    menu: this.resolvedMenu(),
    motion: this.motion(),
    selectedItem: this.selectedItem(),
    extended: this.extended(),
    defaultExtended: this.defaultExtended(),
    onExtendedChange: undefined,
    isExtended: this.isExtended(),
    selectedIndex: this.selectedIndex(),
    className: mergeClassNames<NavigationRailInterface>(
      'navigationRail',
      this.classes(),
      this.hostClass(),
    ),
  }));

  private lastEmittedIndex: number | null = null;

  constructor() {
    afterRenderEffect(() => {
      const idx = this.selectedIndex();
      const items = this.items();
      if (idx == null || idx === this.lastEmittedIndex) return;
      const item = items[idx];
      if (!item) return;
      this.lastEmittedIndex = idx;
      this.itemSelected.emit({
        index: idx,
        label: item.label(),
        icon: item.icon(),
      });
    });

    afterRenderEffect((onCleanup) => {
      const rail = this.rail()?.nativeElement;
      if (!rail) return;
      const controller = createNavigationRailWidthController({
        rail,
        extended: untracked(() => this.isExtended()),
        timing: untracked(() => this.motion()?.timing),
      });
      this.widthController = controller;
      onCleanup(() => {
        controller.destroy();
        if (this.widthController === controller) {
          this.widthController = undefined;
        }
      });
    });

    afterRenderEffect(() => {
      this.widthController?.setExtended(this.isExtended());
    });
  }

  ngOnInit(): void {
    this.extendedState.initialize();
    this.selectedItemState.initialize();
    this.restBounds = getNavigationRailRestStyle(this.isExtended());
  }

  protected toggleExtended(): void {
    this.extendedState.set(getNextNavigationRailExtended(this.isExtended()));
  }

  select(index: number): void {
    this.selectedItemState.set(index);
  }

  indexOf(item: object): number | undefined {
    const idx = this.items().indexOf(item as NavigationRailItem);
    return idx === -1 ? undefined : idx;
  }

  hasPrecedingSection(item: object): boolean {
    const itemEl = (item as NavigationRailItem).nativeElement;
    return this.sections().some((section) => {
      const position = section.nativeElement.compareDocumentPosition(itemEl);
      return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
  }
}

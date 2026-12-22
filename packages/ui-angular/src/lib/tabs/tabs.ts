import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  output,
  viewChild,
  type OnInit,
} from '@angular/core';
import {
  getNextTabIndex,
  tabsStyle,
  type ClassNameComponent,
  type ElementClasses,
  mergeClassNames,
  type TabsInterface,
  type TabsVariant,
} from '@udixio/core';
import {
  createTabsIndicatorController,
  createTabsScrollController,
  type TabsIndicatorController,
  type TabsScrollController,
  resolveInlineKey,
} from '@udixio/core/dom';
import { iChevronLeft } from '@udixio/icons-rounded-400/chevron_left';
import { iChevronRight } from '@udixio/icons-rounded-400/chevron_right';
import { IconButton } from '../icon-button/icon-button';
import { createControllableState } from '../utils/create-controllable-state';
import { createStyle } from '../utils/create-style';
import { TAB_GROUP_CONTEXT } from './tab-group-context';
import { TABS_CONTEXT, type TabsContext } from './tabs-context';
import { Tab } from './tab';

/** Payload emitted when a tab becomes the selected one. */
export interface TabSelectedEvent {
  index: number;
  label?: string;
  icon?: unknown;
}

/**
 * Tabs organize content across different screens and views.
 * @status beta
 * @category Navigation
 * @devx
 * - Project `udx-tab` children; other content is ignored.
 * - Use `selectedTab`/`selectedTabChange` for controlled selection, or
 *   `defaultSelectedTab` (defaults to `0`) when uncontrolled.
 * - Wrapping in a `udx-tab-group` shares its selection automatically; do not
 *   also bind `selectedTab` directly on `udx-tabs` in that case, or the two
 *   owners fight over selection.
 * - With `scrollable`, the tabs scroll sideways when they overflow, the selected
 *   tab is centred, and the edges fade; a fine pointer also gets scroll buttons
 *   on the side that hides tabs. Prefer it to wrapping buttons on narrow screens.
 * @a11y
 * - `role="tablist"` on the scrolling tab list, with a shared sliding indicator
 *   driven by a `@udixio/core/dom` controller on `@udixio/motion`, the same one
 *   the React and Svelte adapters use.
 * - Roving `tabIndex`: ArrowLeft/ArrowRight move focus and selection between
 *   enabled tabs (wrapping), Home/End jump to the first/last enabled tab. The
 *   scroll buttons stay out of the tab order and the accessibility tree.
 * @limitations
 * - Horizontal orientation only.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-tabs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconButton],
  providers: [{ provide: TABS_CONTEXT, useExisting: forwardRef(() => Tabs) }],
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    <div #root [class]="styles()['tabs']">
      @if (scrollable()) {
        <udx-icon-button
          aria-hidden="true"
          label="Scroll tabs back"
          size="xSmall"
          shapeFeedback="none"
          [icon]="scrollBackIcon"
          [tooltip]="false"
          [tabIndex]="-1"
          [class]="styles()['scrollButtonStart']"
          (mousedown)="keepFocus($event)"
          (click)="scrollPage('start')"
        />
      }
      <!-- eslint-disable-next-line @angular-eslint/template/interactive-supports-focus -- the tabs inside take the focus (roving tabindex); the list handles their arrow keys. -->
      <div
        #viewport
        role="tablist"
        [class]="styles()['viewport']"
        (keydown)="handleKeyDown($event)"
      >
        <ng-content select="udx-tab" />
        <span #indicator [class]="styles()['indicator']"></span>
      </div>
      @if (scrollable()) {
        <udx-icon-button
          aria-hidden="true"
          label="Scroll tabs forward"
          size="xSmall"
          shapeFeedback="none"
          [icon]="scrollForwardIcon"
          [tooltip]="false"
          [tabIndex]="-1"
          [class]="styles()['scrollButtonEnd']"
          (mousedown)="keepFocus($event)"
          (click)="scrollPage('end')"
        />
      }
    </div>
  `,
})
export class Tabs implements OnInit, TabsContext {
  private static nextId = 0;

  /** Visual style: `primary` (icon above label) or `secondary` (icon beside label). */
  readonly variant = input<TabsVariant>('primary');
  /** Lets the tabs scroll horizontally and centres the selected tab. When they overflow, their edges fade and, with a fine pointer, scroll buttons appear on the side that hides tabs. */
  readonly scrollable = input(false, { transform: booleanAttribute });
  /** Controlled index of the selected tab. */
  readonly selectedTab = input<number | null>();
  /** Index selected on mount when the tab list is uncontrolled. */
  readonly defaultSelectedTab = input<number | null>(0);
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<TabsInterface> | ClassNameComponent<TabsInterface>
  >();

  /** Emits each accepted selection request and supports `[(selectedTab)]`. */
  readonly selectedTabChange = output<number | null>();
  /** Emits once whenever the resolved selection settles on a given tab. */
  readonly tabSelected = output<TabSelectedEvent>();

  private readonly groupContext = inject(TAB_GROUP_CONTEXT, {
    optional: true,
  });
  readonly hasPanels = computed(() => this.groupContext != null);

  private readonly controlledValue = computed(() =>
    this.selectedTab() !== undefined
      ? this.selectedTab()
      : this.groupContext?.selectedIndex(),
  );

  private readonly selectedTabState = createControllableState({
    value: this.controlledValue,
    defaultValue: this.defaultSelectedTab,
    onChange: (next) => {
      if (this.groupContext && this.selectedTab() === undefined) {
        this.groupContext.select(next);
      } else {
        this.selectedTabChange.emit(next);
      }
    },
    componentName: 'Tabs',
    stateName: 'selectedTab',
  });
  readonly selectedIndex = this.selectedTabState.value;

  private readonly tabsIdValue = `tabs-${Tabs.nextId++}`;
  readonly tabsId = computed(
    () => this.groupContext?.tabsId() ?? this.tabsIdValue,
  );

  private readonly tabs = contentChildren(Tab);

  readonly focusableIndex = computed(() => {
    const items = this.tabs();
    const selected = this.selectedIndex();
    if (selected != null && items[selected] && !items[selected].disabled()) {
      return selected;
    }
    return items.findIndex((tab) => !tab.disabled());
  });

  protected readonly styles = createStyle(tabsStyle, () => ({
    variant: this.variant(),
    scrollable: this.scrollable(),
    selectedTab: this.selectedTab(),
    defaultSelectedTab: this.defaultSelectedTab(),
    selectedIndex: this.selectedIndex(),
    className: mergeClassNames<TabsInterface>(
      'tabs',
      this.classes(),
      this.hostClass(),
    ),
  }));

  protected readonly scrollBackIcon = iChevronLeft;
  protected readonly scrollForwardIcon = iChevronRight;

  private readonly root = viewChild<ElementRef<HTMLElement>>('root');
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly indicator = viewChild<ElementRef<HTMLElement>>('indicator');
  private indicatorController?: TabsIndicatorController;
  private scrollController?: TabsScrollController;
  private lastEmittedIndex: number | null = null;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const viewport = this.viewport()?.nativeElement;
      const indicator = this.indicator()?.nativeElement;
      if (!viewport || !indicator) return;

      const controller = createTabsIndicatorController({
        root: viewport,
        indicator,
        // The `primary` variant's indicator hugs the icon+label content
        // (matching the tab's own intrinsic width), while `secondary` spans
        // the full tab -- mirroring the original single-underline-per-tab
        // implementation, where the content element was only a positioned
        // ancestor for `primary`.
        selectedTab: () => {
          const index = this.selectedIndex();
          if (index == null) return null;
          const tab = this.tabs()[index];
          if (!tab) return null;
          return this.variant() === 'primary'
            ? (tab.contentElement ?? tab.nativeElement)
            : tab.nativeElement;
        },
      });
      this.indicatorController = controller;

      onCleanup(() => {
        controller.destroy();
        if (this.indicatorController === controller) {
          this.indicatorController = undefined;
        }
      });
    });

    // The scroll row exists only while the tabs are scrollable: a row that never scrolls has no overflow to track.
    afterRenderEffect((onCleanup) => {
      if (!this.scrollable()) return;
      const root = this.root()?.nativeElement;
      const viewport = this.viewport()?.nativeElement;
      if (!root || !viewport) return;

      const scroll = createTabsScrollController({ root, viewport });
      this.scrollController = scroll;
      onCleanup(() => {
        scroll.destroy();
        if (this.scrollController === scroll) {
          this.scrollController = undefined;
        }
      });
    });

    afterRenderEffect(() => {
      this.selectedIndex();
      this.variant();
      this.tabs();
      this.scrollable();
      this.indicatorController?.update();
      this.scrollController?.update();
    });

    afterRenderEffect(() => {
      const idx = this.selectedIndex();
      const items = this.tabs();
      if (idx == null || idx === this.lastEmittedIndex) return;
      const tab = items[idx];
      if (!tab) return;
      this.lastEmittedIndex = idx;
      this.tabSelected.emit({
        index: idx,
        label: tab.label(),
        icon: tab.icon(),
      });
      const element = tab.nativeElement;
      if (this.scrollable() && element) {
        this.scrollController?.centreTab(element);
      }
    });
  }

  ngOnInit(): void {
    this.selectedTabState.initialize();
  }

  select(index: number): void {
    this.selectedTabState.set(index);
  }

  /** A press on a scroll button keeps the focus where it is: the roving tab stop, not the button, keeps keyboard focus. */
  protected keepFocus(event: Event): void {
    event.preventDefault();
  }

  protected scrollPage(side: 'start' | 'end'): void {
    this.scrollController?.scrollPage(side);
  }

  indexOf(tab: object): number | undefined {
    const idx = this.tabs().indexOf(tab as Tab);
    return idx === -1 ? undefined : idx;
  }

  protected handleKeyDown(event: KeyboardEvent): void {
    const key = resolveInlineKey(event.key, event.currentTarget as Element);
    if (
      key !== 'ArrowLeft' &&
      key !== 'ArrowRight' &&
      key !== 'Home' &&
      key !== 'End'
    ) {
      return;
    }
    const items = this.tabs();
    if (!items.length) return;
    const currentIndex = this.focusableIndex();
    if (currentIndex < 0) return;

    event.preventDefault();
    const disabled = items.map((tab) => tab.disabled());
    const nextIndex = getNextTabIndex({ key, currentIndex, disabled });
    this.select(nextIndex);
    items[nextIndex]?.nativeElement?.focus();
  }
}

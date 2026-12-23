import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  tabPanelStyle,
  type ClassNameComponent,
  type ElementClasses,
  mergeClassNames,
  type TabPanelInterface,
} from '@udixio/core';
import type { TabPanelPresence } from '@udixio/core/dom';
import { createStyle } from '../utils/create-style';
import { TAB_GROUP_CONTEXT } from './tab-group-context';
import { TAB_PANELS_CONTEXT } from './tab-panels-context';

/**
 * TabPanel holds the content for a single tab. `udx-tab-panels` keeps every
 * panel's content in the DOM, so crawlers and in-page search see it, and
 * hides the inactive ones with the native `hidden` attribute, like the React
 * and Svelte adapters. A panel that is leaving the selection stays displayed
 * and inert until its exit ends. Hidden panels leave the accessibility tree
 * and the tab order.
 * @status beta
 * @parent Tabs
 * @category Navigation
 * @devx
 * - Must be rendered inside a `udx-tab-panels`, itself inside a `udx-tab-group`.
 * - Pass `lazy` for heavy content that should render only while the panel is selected.
 * @a11y
 * - Exposes `role="tabpanel"`, an `id`/`aria-labelledby` pair matching the
 *   connected `udx-tab`, and `tabIndex={0}` while active so keyboard users
 *   can move focus into the panel content.
 * @limitations
 * - A panel that is not `lazy` keeps its state while hidden (form input,
 *   scroll position), in all three adapters.
 * - A `lazy` panel removes its content from the DOM while it is not selected.
 */
@Component({
  selector: 'udx-tab-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    style: 'display: block',
    role: 'tabpanel',
    '[id]': 'domId()',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.tabindex]': "presence() === 'shown' ? 0 : null",
    '[attr.inert]': "presence() === 'leaving' ? '' : null",
    '[hidden]': "presence() === 'hidden'",
    '[class]': 'styles()["tabPanel"]',
  },
  template: `
    @if (!lazy() || presence() !== 'hidden') {
      <ng-content />
    }
  `,
})
export class TabPanel {
  /** Renders the content only while this panel is selected. By default every panel stays in the DOM, hidden while inactive. */
  readonly lazy = input(false, { transform: booleanAttribute });

  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<TabPanelInterface> | ClassNameComponent<TabPanelInterface>
  >();

  /** The host element that `udx-tab-panels` moves through its motion. */
  readonly hostElement: HTMLElement = inject(ElementRef<HTMLElement>)
    .nativeElement;

  private readonly groupContext = inject(TAB_GROUP_CONTEXT, { optional: true });
  private readonly panelsContext = inject(TAB_PANELS_CONTEXT, {
    optional: true,
  });

  protected readonly resolvedIndex = computed(() =>
    this.panelsContext?.indexOf(this),
  );
  protected readonly presence = computed<TabPanelPresence>(
    () => this.panelsContext?.presenceOf(this.resolvedIndex()) ?? 'hidden',
  );
  protected readonly domId = computed(() => {
    const tabsId = this.groupContext?.tabsId();
    const index = this.resolvedIndex();
    return tabsId != null && index != null
      ? `tabpanel-${tabsId}-${index}`
      : undefined;
  });
  protected readonly labelledBy = computed(() => {
    const tabsId = this.groupContext?.tabsId();
    const index = this.resolvedIndex();
    return tabsId != null && index != null
      ? `tab-${tabsId}-${index}`
      : undefined;
  });

  protected readonly styles = createStyle(tabPanelStyle, () => ({
    index: this.resolvedIndex(),
    tabsId: this.groupContext?.tabsId(),
    className: mergeClassNames<TabPanelInterface>(
      'tabPanel',
      this.classes(),
      this.hostClass(),
    ),
  }));
}

import {
  ChangeDetectionStrategy,
  Component,
  type OnDestroy,
  type OnInit,
  afterRenderEffect,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  tabPanelsStyle,
  type ClassNameComponent,
  type ElementClasses,
  mergeClassNames,
  type TabPanelsInterface,
} from '@udixio/core';
import {
  createTabPanelsController,
  type TabPanelPresence,
  type TabPanelsController,
} from '@udixio/core/dom';
import { createStyle } from '../utils/create-style';
import { TAB_GROUP_CONTEXT } from './tab-group-context';
import {
  TAB_PANELS_CONTEXT,
  type TabPanelsContext,
} from './tab-panels-context';
import { TabPanel } from './tab-panel';

/**
 * TabPanels hosts every projected `udx-tab-panel` and moves them: when the
 * selection changes, the outgoing panel slides out, then the incoming one
 * slides in from the side it comes from. Each panel resolves its state from
 * the shared `udx-tab-group` selection.
 * @status beta
 * @parent Tabs
 * @category Navigation
 * @devx
 * - Requires a `udx-tab-group` ancestor; otherwise it warns and every panel
 *   stays hidden.
 * @a11y
 * - Renders a plain wrapper `div`; the `tabpanel` role and its `id`/
 *   `aria-labelledby` pair live on the connected `udx-tab-panel`.
 * @limitations
 * - Unlike React, every projected `udx-tab-panel` keeps its component
 *   instance alive; inactive panels are hidden with the native `hidden`
 *   attribute instead of being unmounted.
 * - `[class.x]` and `[ngClass]` bind to the `display: contents` host and have no visible effect; use `class`, `[class]`, or `classes`.
 */
@Component({
  selector: 'udx-tab-panels',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: TAB_PANELS_CONTEXT, useExisting: forwardRef(() => TabPanels) },
  ],
  host: { class: '[&:not([hidden])]:contents', 'data-motion-box': 'child' },
  template: `
    <div [class]="styles()['tabPanels']">
      <ng-content select="udx-tab-panel" />
    </div>
  `,
})
export class TabPanels implements TabPanelsContext, OnInit, OnDestroy {
  /** Classes applied to the root element. Angular's native `class` attribute and `[class]` binding land here, merged with the component's own classes. */
  readonly hostClass = input<string>('', { alias: 'class' });

  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  readonly classes = input<
    ElementClasses<TabPanelsInterface> | ClassNameComponent<TabPanelsInterface>
  >();

  private readonly groupContext = inject(TAB_GROUP_CONTEXT, {
    optional: true,
  });
  private readonly panels = contentChildren(TabPanel);
  /** Bumped when the presence of a panel changes, so the panels that read it render again. */
  private readonly revision = signal(0);
  private controller?: TabPanelsController;
  private warned = false;

  protected readonly styles = createStyle(tabPanelsStyle, () => ({
    className: mergeClassNames<TabPanelsInterface>(
      'tabPanels',
      this.classes(),
      this.hostClass(),
    ),
  }));

  constructor() {
    // The selection moves the panels. Runs once the view has been checked for the new selection; the presence it sets renders
    // again before the next paint.
    effect(() => {
      const selected = this.groupContext?.selectedIndex() ?? null;
      untracked(() => this.controller?.select(selected));
    });

    // After each change of the presence or of the panels: connects the panel elements, releases a finished exit and starts a pending enter.
    afterRenderEffect(() => {
      const panels = this.panels();
      void this.revision();
      const controller = this.controller;
      if (!controller) return;
      panels.forEach((panel, index) =>
        controller.attach(index, panel.hostElement),
      );
      controller.flush();
    });

    afterRenderEffect(() => {
      if (this.groupContext || this.warned) return;
      this.warned = true;
      console.warn('udx-tab-panels must be used within a udx-tab-group');
    });
  }

  ngOnInit(): void {
    // The group initialises its uncontrolled selection in its own ngOnInit, which runs first.
    this.controller = createTabPanelsController({
      selectedIndex: untracked(
        () => this.groupContext?.selectedIndex() ?? null,
      ),
      onChange: () => this.revision.update((count) => count + 1),
    });
  }

  ngOnDestroy(): void {
    this.controller?.destroy();
  }

  indexOf(panel: object): number | undefined {
    const idx = this.panels().indexOf(panel as TabPanel);
    return idx === -1 ? undefined : idx;
  }

  presenceOf(index: number | undefined): TabPanelPresence {
    this.revision();
    return index === undefined || !this.controller
      ? 'hidden'
      : this.controller.presence(index);
  }
}

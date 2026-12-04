import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Tab } from './tab';
import { Tabs } from './tabs';
import { TabGroup } from './tab-group';
import { TabPanels } from './tab-panels';
import { TabPanel } from './tab-panel';

@Component({
  standalone: true,
  imports: [Tabs, Tab],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-tabs
      [selectedTab]="selectedTab()"
      [defaultSelectedTab]="defaultSelectedTab()"
      (selectedTabChange)="selectedTabChanges.push($event)"
    >
      <udx-tab label="One" />
      <udx-tab label="Two" [disabled]="twoDisabled()" />
      <udx-tab label="Three" />
    </udx-tabs>
  `,
})
class TabsTestHost {
  readonly selectedTab = signal<number | null | undefined>(undefined);
  readonly defaultSelectedTab = signal<number | null>(0);
  readonly twoDisabled = signal(false);
  readonly selectedTabChanges: (number | null)[] = [];
}

function tabButton(fixture: ComponentFixture<TabsTestHost>, label: string) {
  return Array.from(
    fixture.nativeElement.querySelectorAll('[role="tab"]'),
  ).find((el) => (el as HTMLElement).textContent?.trim() === label) as
    HTMLElement | undefined;
}

describe('Tabs (Angular, consuming @udixio/core)', () => {
  let fixture: ComponentFixture<TabsTestHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TabsTestHost],
    }).compileComponents();
    fixture = TestBed.createComponent(TabsTestHost);
  });

  it('owns an uncontrolled selection defaulting to the first tab', () => {
    fixture.detectChanges();

    expect(tabButton(fixture, 'One')?.getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(tabButton(fixture, 'Two')?.getAttribute('aria-selected')).toBe(
      'false',
    );
  });

  it('moves the uncontrolled selection on click and notifies once', () => {
    fixture.detectChanges();

    tabButton(fixture, 'Three')!.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedTabChanges).toEqual([2]);
    expect(tabButton(fixture, 'Three')?.getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('requests a controlled change without mutating the rendered selection', () => {
    fixture.componentInstance.selectedTab.set(0);
    fixture.detectChanges();

    tabButton(fixture, 'Three')!.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedTabChanges).toEqual([2]);
    expect(tabButton(fixture, 'One')?.getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('renders the selection the controlled owner assigns', () => {
    fixture.componentInstance.selectedTab.set(0);
    fixture.detectChanges();
    expect(tabButton(fixture, 'One')?.getAttribute('aria-selected')).toBe(
      'true',
    );

    fixture.componentInstance.selectedTab.set(1);
    fixture.detectChanges();
    expect(tabButton(fixture, 'Two')?.getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('does not select a disabled tab on click', () => {
    fixture.componentInstance.twoDisabled.set(true);
    fixture.detectChanges();

    tabButton(fixture, 'Two')!.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedTabChanges).toEqual([]);
    expect(tabButton(fixture, 'One')?.getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('uses a roving tabIndex with a single stop in the tab order', () => {
    fixture.componentInstance.selectedTab.set(1);
    fixture.detectChanges();

    expect(tabButton(fixture, 'One')?.getAttribute('tabindex')).toBe('-1');
    expect(tabButton(fixture, 'Two')?.getAttribute('tabindex')).toBe('0');
  });

  it('moves selection with ArrowRight, wrapping and skipping disabled tabs', () => {
    fixture.componentInstance.twoDisabled.set(true);
    fixture.detectChanges();

    tabButton(fixture, 'One')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    fixture.detectChanges();
    expect(tabButton(fixture, 'Three')?.getAttribute('aria-selected')).toBe(
      'true',
    );

    tabButton(fixture, 'Three')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    fixture.detectChanges();
    expect(tabButton(fixture, 'One')?.getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('jumps to the first/last enabled tab on Home/End', () => {
    fixture.componentInstance.selectedTab.set(1);
    fixture.detectChanges();

    tabButton(fixture, 'Two')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedTabChanges).toEqual([2]);
  });

  it('does not wire aria-controls without a connected TabPanels', () => {
    fixture.detectChanges();
    expect(tabButton(fixture, 'One')?.hasAttribute('aria-controls')).toBe(
      false,
    );
  });
});

@Component({
  standalone: true,
  imports: [Tabs, Tab],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-tabs [variant]="variant()">
      <udx-tab label="One" />
    </udx-tabs>
  `,
})
class TabsVariantTestHost {
  readonly variant = signal<'primary' | 'secondary'>('primary');
}

function mockContentAndTabRects(width: { content: number; tab: number }) {
  const original = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const value = this.classList.contains('content')
      ? width.content
      : this.classList.contains('tab')
        ? width.tab
        : 0;
    return {
      left: 0,
      top: 0,
      right: value,
      bottom: 0,
      width: value,
      height: 0,
      x: 0,
      y: 0,
      toJSON() {},
    } as DOMRect;
  };
  return () => {
    HTMLElement.prototype.getBoundingClientRect = original;
  };
}

describe('Tabs indicator width source per variant (Angular)', () => {
  // Regression test: the original implementation nested the underline
  // inside the tab's content span and only made that span a positioned
  // ancestor for `primary` (the `secondary` variant's underline escaped to
  // the full tab button). Collapsing both variants onto one full-tab-width
  // measurement silently dropped that distinction.
  it('measures the icon+label content, not the full tab, for the primary variant', () => {
    const restore = mockContentAndTabRects({ content: 40, tab: 200 });
    try {
      TestBed.configureTestingModule({ imports: [TabsVariantTestHost] });
      const fixture = TestBed.createComponent(TabsVariantTestHost);
      fixture.detectChanges();

      const indicator = fixture.nativeElement.querySelector(
        '.indicator',
      ) as HTMLElement;
      expect(indicator.style.width).toBe('40px');
    } finally {
      restore();
    }
  });

  it('measures the full tab, not just the content, for the secondary variant', () => {
    const restore = mockContentAndTabRects({ content: 40, tab: 200 });
    try {
      TestBed.configureTestingModule({ imports: [TabsVariantTestHost] });
      const fixture = TestBed.createComponent(TabsVariantTestHost);
      fixture.componentInstance.variant.set('secondary');
      fixture.detectChanges();

      const indicator = fixture.nativeElement.querySelector(
        '.indicator',
      ) as HTMLElement;
      expect(indicator.style.width).toBe('200px');
    } finally {
      restore();
    }
  });
});

@Component({
  standalone: true,
  imports: [Tab, Tabs, TabGroup, TabPanels, TabPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-tab-group
      [selectedTab]="selectedTab()"
      [defaultSelectedTab]="defaultSelectedTab()"
      (selectedTabChange)="selectedTabChanges.push($event)"
    >
      <udx-tabs>
        <udx-tab label="One" />
        <udx-tab label="Two" />
      </udx-tabs>
      <udx-tab-panels>
        <udx-tab-panel>First content</udx-tab-panel>
        <udx-tab-panel>Second content</udx-tab-panel>
      </udx-tab-panels>
    </udx-tab-group>
  `,
})
class TabGroupTestHost {
  readonly selectedTab = signal<number | null | undefined>(undefined);
  readonly defaultSelectedTab = signal<number | null>(0);
  readonly selectedTabChanges: (number | null)[] = [];
}

@Component({
  standalone: true,
  imports: [TabGroup, Tabs, Tab, TabPanels, TabPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-tab-group [defaultSelectedTab]="0">
      <udx-tabs>
        <udx-tab label="One" />
        <udx-tab label="Two" />
      </udx-tabs>
      <udx-tab-panels>
        <udx-tab-panel>First content</udx-tab-panel>
        <udx-tab-panel lazy>Second content</udx-tab-panel>
      </udx-tab-panels>
    </udx-tab-group>
  `,
})
class LazyTabPanelTestHost {}

describe('TabPanel lazy (Angular)', () => {
  it('renders a lazy panel only while it is selected', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [LazyTabPanelTestHost],
    }).createComponent(LazyTabPanelTestHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('First content');
    expect(root.textContent).not.toContain('Second content');

    tabButton(fixture as any, 'Two')!.click();
    fixture.detectChanges();
    // The lazy panel mounts once the first one has left.
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root.textContent).toContain('Second content');
  });
});

describe('TabGroup + Tabs + TabPanels (Angular)', () => {
  let fixture: ComponentFixture<TabGroupTestHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TabGroupTestHost],
    }).compileComponents();
    fixture = TestBed.createComponent(TabGroupTestHost);
  });

  it('connects Tabs selection to the matching TabPanel via matching ids', () => {
    fixture.detectChanges();

    const tab = tabButton(fixture as any, 'One')!;
    const panel = fixture.nativeElement.querySelector(
      '[role="tabpanel"]:not([hidden])',
    ) as HTMLElement;

    expect(tab.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    expect(panel.textContent).toContain('First content');
  });

  it('hides every panel except the one matching the selected tab', async () => {
    fixture.detectChanges();

    tabButton(fixture as any, 'Two')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const panels: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('[role="tabpanel"]'),
    );
    const hiddenPanels = panels.filter((panel) => panel.hidden);
    const visiblePanels = panels.filter((panel) => !panel.hidden);

    expect(visiblePanels).toHaveLength(1);
    expect(visiblePanels[0].textContent).toContain('Second content');
    expect(hiddenPanels).toHaveLength(1);
  });

  it('shares a controlled selection between Tabs and TabPanels', () => {
    fixture.componentInstance.selectedTab.set(0);
    fixture.detectChanges();

    tabButton(fixture as any, 'Two')!.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedTabChanges).toEqual([1]);
    // TabGroup is controlled: the host has not re-rendered with the new
    // value yet, so the first panel is still the visible one.
    const visiblePanel = fixture.nativeElement.querySelector(
      '[role="tabpanel"]:not([hidden])',
    ) as HTMLElement;
    expect(visiblePanel.textContent).toContain('First content');
  });

  it('keeps the outgoing panel inert while it leaves, then shows the incoming one', async () => {
    fixture.detectChanges();

    tabButton(fixture as any, 'Two')!.click();
    fixture.detectChanges();

    const panels: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('[role="tabpanel"]'),
    );
    expect(panels[0]!.hasAttribute('inert')).toBe(true);
    expect(panels[0]!.hidden).toBe(false);
    expect(panels[1]!.hidden).toBe(true);

    await fixture.whenStable();
    fixture.detectChanges();

    expect(panels[0]!.hidden).toBe(true);
    expect(panels[0]!.hasAttribute('inert')).toBe(false);
    expect(panels[1]!.hidden).toBe(false);
  });
});

@Component({
  standalone: true,
  imports: [TabGroup, Tabs, Tab, TabPanels, TabPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-tab-group [defaultSelectedTab]="0">
      <udx-tabs><udx-tab label="A" /></udx-tabs>
      <udx-tab-panels>
        <udx-tab-panel class="p-8 absolute">Panel A</udx-tab-panel>
      </udx-tab-panels>
    </udx-tab-group>
  `,
})
class TabPanelClassHost {}

describe('TabPanel class alias (host is the root)', () => {
  it('merges the consumer class into the host [class] binding through twMerge', () => {
    TestBed.configureTestingModule({ imports: [TabPanelClassHost] });
    const f = TestBed.createComponent(TabPanelClassHost);
    f.detectChanges();
    const panel: HTMLElement = f.nativeElement.querySelector('udx-tab-panel');
    expect(panel.className).toContain('tab-panel');
    expect(panel.className).toContain('p-8');
    // The style default is `relative` (getClassNames unshifts it on the root).
    // Through twMerge the consumer's `absolute` must replace it, not sit beside it.
    expect(panel.className).toContain('absolute');
    expect(panel.className.split(/\s+/)).not.toContain('relative');
  });
});

@Component({
  standalone: true,
  imports: [Tabs, Tab],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-tabs [scrollable]="scrollable()">
      <udx-tab label="One" />
      <udx-tab label="Two" />
    </udx-tabs>
  `,
})
class ScrollableTabsTestHost {
  readonly scrollable = signal(false);
}

describe('Tabs scroll affordance (Angular)', () => {
  let fixture: ComponentFixture<ScrollableTabsTestHost>;
  let scrollBy: jest.Mock;

  beforeEach(async () => {
    // jsdom has no element scrolling: the controller's scrollBy is replaced with a spy.
    scrollBy = jest.fn();
    Object.defineProperty(Element.prototype, 'scrollBy', {
      configurable: true,
      value: scrollBy,
    });
    await TestBed.configureTestingModule({
      imports: [ScrollableTabsTestHost],
    }).compileComponents();
    fixture = TestBed.createComponent(ScrollableTabsTestHost);
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'scrollBy');
  });

  const scrollButtons = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('udx-icon-button'));
  const innerButton = (host: HTMLElement) =>
    host.querySelector('button') as HTMLButtonElement;
  const tabNamed = (label: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]')).find(
      (el) => (el as HTMLElement).textContent?.trim() === label,
    ) as HTMLElement | undefined;
  const makeScrollable = () => {
    fixture.componentInstance.scrollable.set(true);
    fixture.detectChanges();
  };

  it('renders no scroll buttons unless the tabs are scrollable', () => {
    fixture.detectChanges();

    expect(scrollButtons()).toHaveLength(0);
  });

  it('keeps the scroll buttons out of the tab order and the accessibility tree', () => {
    makeScrollable();

    const buttons = scrollButtons();
    expect(buttons).toHaveLength(2);
    for (const host of buttons) {
      expect(host.getAttribute('aria-hidden')).toBe('true');
      expect(innerButton(host).getAttribute('tabindex')).toBe('-1');
    }
  });

  it('pages the tab row with a scroll button, smoothly', () => {
    makeScrollable();
    scrollBy.mockClear();

    innerButton(scrollButtons()[1]).click();

    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth' }),
    );
  });

  it('keeps keyboard focus on the roving tab when a scroll button is pressed', () => {
    makeScrollable();
    const event = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    });

    innerButton(scrollButtons()[1]).dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it('scrolls the selected tab to the centre of a scrollable row', () => {
    makeScrollable();
    scrollBy.mockClear();

    tabNamed('Two')?.click();
    fixture.detectChanges();

    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth' }),
    );
  });

  it('does not scroll the row to the selected tab unless it is scrollable', () => {
    fixture.detectChanges();

    tabNamed('Two')?.click();
    fixture.detectChanges();

    expect(scrollBy).not.toHaveBeenCalled();
  });
});

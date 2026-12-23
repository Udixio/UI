import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ContextMenu } from '../context-menu/context-menu';
import { Menu } from './menu';
import { MenuGroup } from './menu-group';
import { MenuItem } from './menu-item';
import { MenuSubmenu } from './menu-submenu';

@Component({
  standalone: true,
  imports: [Menu, MenuItem, MenuSubmenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-menu accessibleLabel="Document actions">
      <udx-menu-submenu label="Share" [lazy]="lazy()">
        <udx-menu-item label="Copy link" />
      </udx-menu-submenu>
      <udx-menu-item label="Rename" />
    </udx-menu>
  `,
})
class SubmenuTestHost {
  readonly lazy = signal(false);
}

describe('MenuSubmenu (Angular)', () => {
  let fixture: ComponentFixture<SubmenuTestHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubmenuTestHost],
    }).compileComponents();
    fixture = TestBed.createComponent(SubmenuTestHost);
  });

  const surface = () =>
    fixture.nativeElement.querySelector(
      '[data-menu-submenu-surface]',
    ) as HTMLElement | null;

  it('keeps a closed submenu in the DOM, hidden', () => {
    fixture.detectChanges();

    expect(surface()).not.toBeNull();
    expect(surface()!.hidden).toBe(true);
    expect(surface()!.textContent).toContain('Copy link');
  });

  it('shows the submenu when it opens', () => {
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector(
      '[role="menuitem"][aria-haspopup="menu"]',
    ) as HTMLElement;

    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    fixture.detectChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(surface()!.hidden).toBe(false);
  });

  it('renders nothing of a lazy submenu while it is closed', () => {
    fixture.componentInstance.lazy.set(true);
    fixture.detectChanges();

    expect(surface()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Copy link');
  });

  /** Lets the exit's promise chain run, then renders what it changed. */
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const openWithKeyboard = () => {
    const trigger = fixture.nativeElement.querySelector(
      '[role="menuitem"][aria-haspopup="menu"]',
    ) as HTMLElement;
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    fixture.detectChanges();
    return trigger;
  };

  const closeWithEscape = () => {
    const nested = surface()!.querySelector('[role="menu"]') as HTMLElement;
    nested.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();
  };

  it('grows the submenu from its trigger and keeps it shown, inert, until its exit ends', async () => {
    fixture.detectChanges();
    const trigger = openWithKeyboard();
    const nested = surface()!.querySelector('[role="menu"]') as HTMLElement;
    // The motion controller points the scale at the trigger.
    expect(nested.style.transformOrigin).not.toBe('');

    closeWithEscape();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    // Closed at once for assistive technologies and the keyboard, still seen until the exit has played.
    expect(surface()!.hasAttribute('inert')).toBe(true);
    expect(surface()!.hidden).toBe(false);

    await settle();
    expect(surface()!.hidden).toBe(true);
  });

  it('keeps a lazy submenu rendered until its exit ends', async () => {
    fixture.componentInstance.lazy.set(true);
    fixture.detectChanges();
    openWithKeyboard();
    expect(surface()).not.toBeNull();

    closeWithEscape();
    expect(surface()).not.toBeNull();

    await settle();
    expect(surface()).toBeNull();
  });
});

@Component({
  standalone: true,
  imports: [ContextMenu, Menu, MenuGroup, MenuItem, MenuSubmenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-menu accessibleLabel="Document actions">
      <udx-menu-item label="Rename" />
      <udx-menu-submenu label="Share" variant="vibrant">
        <udx-menu-group><udx-menu-item label="Copy link" /></udx-menu-group>
      </udx-menu-submenu>
    </udx-menu>
    <udx-context-menu accessibleLabel="Grouped">
      <button contextMenuTrigger type="button">Grouped trigger</button>
      <udx-menu-group><udx-menu-item label="Cut" /></udx-menu-group>
    </udx-context-menu>
    <udx-context-menu accessibleLabel="Plain">
      <button contextMenuTrigger type="button">Plain trigger</button>
      <udx-menu-item label="Paste" />
    </udx-context-menu>
  `,
})
class ProjectedGroupsHost {}

describe('Menu groups projected through another component (Angular)', () => {
  let fixture: ComponentFixture<ProjectedGroupsHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectedGroupsHost],
    }).compileComponents();
    fixture = TestBed.createComponent(ProjectedGroupsHost);
    fixture.detectChanges();
  });

  /** A menu that holds groups leaves its surface (padding, shadow) to them. */
  const hasSurface = (name: string) => {
    const menu: HTMLElement = fixture.nativeElement.querySelector(
      `[role="menu"][aria-label="${name}"]`,
    );
    return menu.classList.contains('shadow-2');
  };

  const openContextMenu = (name: string) => {
    const trigger = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('[contextMenuTrigger]'),
    ).find((element) => element.textContent === name)!;
    trigger.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
  };

  it('gives the surface of a ContextMenu to its groups', () => {
    openContextMenu('Grouped trigger');
    openContextMenu('Plain trigger');

    expect(hasSurface('Grouped')).toBe(false);
    expect(hasSurface('Plain')).toBe(true);
  });

  it('gives the surface of a submenu to its groups, not the one of its parent', () => {
    expect(hasSurface('Share submenu')).toBe(false);
    expect(hasSurface('Document actions')).toBe(true);
  });

  it('colours the groups of a submenu with its own variant', () => {
    const group: HTMLElement =
      fixture.nativeElement.querySelector('udx-menu-group');
    expect(group.classList.contains('bg-tertiary-container')).toBe(true);
  });
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Menu } from '../menu/menu';
import { MenuItem } from '../menu/menu-item';
import { Divider } from './divider';

expect.extend(toHaveNoViolations);

@Component({
  standalone: true,
  imports: [Divider],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <udx-divider />
      <udx-divider orientation="vertical" />
    </main>
  `,
})
class AccessibilityDividerHost {}

@Component({
  standalone: true,
  imports: [Divider, Menu, MenuItem],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-menu [purpose]="purpose()" accessibleLabel="Countries">
      <udx-menu-item label="France" />
      <udx-divider />
      <udx-menu-item label="Japan" />
    </udx-menu>
  `,
})
class MenuDividerHost {
  readonly purpose = signal<'actions' | 'selection'>('selection');
}

describe('Divider (Angular, consuming @udixio/core)', () => {
  let fixture: ComponentFixture<Divider>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Divider, AccessibilityDividerHost],
    }).compileComponents();
    fixture = TestBed.createComponent(Divider);
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders a native hr with the horizontal treatment by default', () => {
    fixture.detectChanges();

    const divider: HTMLHRElement = fixture.nativeElement.querySelector('hr');
    expect(divider).not.toBeNull();
    expect(divider.className).toContain('border-t');
    expect(divider.getAttribute('aria-orientation')).toBeNull();
  });

  it('applies the vertical treatment and aria-orientation when requested', () => {
    fixture.componentRef.setInput('orientation', 'vertical');
    fixture.detectChanges();

    const divider: HTMLHRElement = fixture.nativeElement.querySelector('hr');
    expect(divider.className).toContain('border-s');
    expect(divider.getAttribute('aria-orientation')).toBe('vertical');
  });

  it('exposes the resolved state to a className function', () => {
    fixture.componentRef.setInput('orientation', 'vertical');
    fixture.componentRef.setInput(
      'classes',
      ({ orientation }: { orientation?: string }) => ({
        divider:
          orientation === 'vertical' ? 'custom-vertical' : 'custom-horizontal',
      }),
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('hr').className).toContain(
      'custom-vertical',
    );
  });

  it('has no axe violations in either orientation', async () => {
    const hostFixture = TestBed.createComponent(AccessibilityDividerHost);
    hostFixture.detectChanges();

    expect(await axe(hostFixture.nativeElement)).toHaveNoViolations();
  });

  it('is presentational among the options of a selection menu, and a separator among commands', async () => {
    const hostFixture = TestBed.createComponent(MenuDividerHost);
    hostFixture.detectChanges();
    const divider: HTMLHRElement =
      hostFixture.nativeElement.querySelector('hr');
    expect(divider.getAttribute('role')).toBe('presentation');
    expect(await axe(hostFixture.nativeElement)).toHaveNoViolations();

    hostFixture.componentInstance.purpose.set('actions');
    hostFixture.detectChanges();
    expect(divider.hasAttribute('role')).toBe(false);
    expect(await axe(hostFixture.nativeElement)).toHaveNoViolations();
  });
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Button } from './button';

expect.extend(toHaveNoViolations);

@Component({
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button label="Fallback label">
      <strong>Projected label</strong>
    </udx-button>
  `,
})
class ProjectedButtonHost {}

@Component({
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button
      label="Documentation"
      href="/docs"
      aria-label="Documentation link"
      aria-describedby="button-help"
      aria-current="page"
      target="_blank"
      rel="noreferrer"
      [tabIndex]="2"
    />
  `,
})
class AccessibleLinkButtonHost {}

@Component({
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button
      label="Details"
      aria-controls="details-panel"
      [aria-expanded]="open()"
      (click)="open.set(!open())"
    />
  `,
})
class DisclosureButtonHost {
  readonly open = signal(false);
}

@Component({
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <udx-button
      label="Toggle"
      toggleable
      (click)="actions += 1"
      (pressedChange)="pressed = $event"
    />
  `,
})
class InteractiveButtonHost {
  actions = 0;
  pressed = false;
}

@Component({
  standalone: true,
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<udx-button label="Go" class="mt-4" [class]="extra()" />`,
})
class ClassAliasHost {
  readonly extra = signal('shadow-1');
}

describe('Button (Angular, consuming @udixio/core)', () => {
  let fixture: ComponentFixture<Button>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        Button,
        ProjectedButtonHost,
        AccessibleLinkButtonHost,
        InteractiveButtonHost,
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Button);
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('keeps an unlabeled native control out of rendering and the accessibility tree', () => {
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.hidden).toBe(true);
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-hidden')).toBe('true');
  });

  it('applies the shared Tailwind classes from @udixio/core (filled variant)', () => {
    fixture.componentRef.setInput('label', 'Envoyer');
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    // Classes produced by @udixio/core's buttonStyle — same source as React.
    expect(button.className).toContain('bg-primary');
    expect(button.className).toContain('text-on-primary');
    expect(button.textContent?.trim()).toBe('Envoyer');
    expect(button.querySelector('.touch-target')).not.toBeNull();
    const stateLayerHost: HTMLElement | null =
      button.querySelector('udx-state-layer');
    const stateLayer: HTMLElement | null = button.querySelector('.state-layer');
    expect(stateLayer).not.toBeNull();
    expect(button.style.borderRadius).toBe('40px');
    expect(button.style.transition).toBe('');
    expect(button.className).not.toContain('active:rounded');
    expect(stateLayerHost?.style.borderRadius).toBe('inherit');
    expect(stateLayer?.style.borderRadius).toBe('inherit');
  });

  it('renders icons and the shared loading indicator', () => {
    fixture.componentRef.setInput('label', 'Ajouter');
    fixture.componentRef.setInput(
      'icon',
      '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>',
    );
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.querySelector('udx-icon svg')).not.toBeNull();

    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    const loadingIndicator: SVGElement | null = button.querySelector(
      'udx-button-loading-indicator svg',
    );
    expect(loadingIndicator).not.toBeNull();
    expect(loadingIndicator?.getAttribute('viewBox')).toBe('0 0 48 48');
    expect(loadingIndicator?.querySelector('circle')?.getAttribute('r')).toBe(
      '22',
    );
    expect(loadingIndicator?.style.stroke).toBe('var(--color-on-primary)');
    expect(button.querySelector('.label')?.className).toContain('opacity-0');
    expect(button.querySelector('.label')?.className).not.toContain(
      'invisible',
    );
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.textContent).toContain('Ajouter');
    expect(button.className).toContain('cursor-default');
    expect(button.className).not.toContain('hover:shadow-1');
  });

  it('projects custom content with the label as fallback', () => {
    const hostFixture = TestBed.createComponent(ProjectedButtonHost);
    hostFixture.detectChanges();

    const button: HTMLButtonElement =
      hostFixture.nativeElement.querySelector('button');
    hostFixture.detectChanges();
    expect(button.hidden).toBe(false);
    expect(button.textContent?.trim()).toBe('Projected label');
    expect(button.textContent).not.toContain('Fallback label');
    expect(button.getAttribute('aria-label')).toBeNull();
    // The host has no box: declared by data-motion-box="child", display: contents by a class that yields to [hidden].
    const buttonHost: HTMLElement =
      hostFixture.nativeElement.querySelector('udx-button');
    expect(buttonHost.getAttribute('data-motion-box')).toBe('child');
    expect(buttonHost.classList.contains('[&:not([hidden])]:contents')).toBe(
      true,
    );
  });

  it('owns state initialized by defaultPressed in uncontrolled mode', () => {
    fixture.componentRef.setInput('label', 'Toggle');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('defaultPressed', true);
    const emitted: boolean[] = [];
    fixture.componentInstance.pressedChange.subscribe((value) =>
      emitted.push(value),
    );
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.style.borderRadius).toBe('16px');
    expect(button.className).toContain('rounded-[16px]');
    expect(button.className).not.toContain('rounded-[40px]');

    button.click();
    fixture.detectChanges();

    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(emitted).toEqual([false]);
  });

  it('requests controlled changes without mutating the owned value', () => {
    fixture.componentRef.setInput('label', 'Toggle');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('pressed', false);
    const emitted: boolean[] = [];
    fixture.componentInstance.pressedChange.subscribe((value) =>
      emitted.push(value),
    );
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    button.click();
    fixture.detectChanges();

    expect(emitted).toEqual([true]);
    expect(button.getAttribute('aria-pressed')).toBe('false');

    fixture.componentRef.setInput('pressed', true);
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('preserves undefined as uncontrolled through the pressed input transform', () => {
    fixture.componentRef.setInput('label', 'Toggle');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('pressed', undefined);
    fixture.componentRef.setInput('defaultPressed', true);
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-pressed')).toBe('true');

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it.each(['disabled', 'loading'])(
    'blocks pressed changes while %s',
    (prop) => {
      fixture.componentRef.setInput('label', 'Toggle');
      fixture.componentRef.setInput('toggleable', true);
      fixture.componentRef.setInput(prop, true);
      const emitted: boolean[] = [];
      fixture.componentInstance.pressedChange.subscribe((value) =>
        emitted.push(value),
      );
      fixture.detectChanges();

      fixture.nativeElement.querySelector('button').click();

      expect(emitted).toEqual([]);
    },
  );

  it('normalizes variant aliases through the shared core behavior', () => {
    fixture.componentRef.setInput('label', 'Secondary');
    fixture.componentRef.setInput('variant', 'secondary');
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.className).toContain('bg-secondary-container');
  });

  it('uses the semantic content color for toggle loading indicators', () => {
    fixture.componentRef.setInput('label', 'Toggle');
    fixture.componentRef.setInput('variant', 'tonal');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('defaultPressed', true);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    const indicator: SVGElement = fixture.nativeElement.querySelector(
      'udx-button-loading-indicator svg',
    );
    expect(indicator.style.stroke).toBe('var(--color-on-secondary)');
  });

  it('keeps navigation links out of toggle-button semantics', () => {
    fixture.componentRef.setInput('label', 'Destination');
    fixture.componentRef.setInput('href', '/destination');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('defaultPressed', true);
    const emitted: boolean[] = [];
    fixture.componentInstance.pressedChange.subscribe((value) =>
      emitted.push(value),
    );
    fixture.detectChanges();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    expect(link.hasAttribute('aria-pressed')).toBe(false);
    expect(link.className).toContain('bg-primary');
    link.addEventListener('click', (event) => event.preventDefault(), {
      once: true,
    });
    link.click();
    expect(emitted).toEqual([]);
  });

  it('keeps action and pressed-change events independent', () => {
    const hostFixture = TestBed.createComponent(InteractiveButtonHost);
    hostFixture.detectChanges();

    hostFixture.nativeElement.querySelector('button').click();
    hostFixture.detectChanges();

    expect(hostFixture.componentInstance.actions).toBe(1);
    expect(hostFixture.componentInstance.pressed).toBe(true);
  });

  it.each(['Enter', ' '])('preserves native %s keyboard activation', (key) => {
    const hostFixture = TestBed.createComponent(InteractiveButtonHost);
    hostFixture.detectChanges();
    const button: HTMLButtonElement =
      hostFixture.nativeElement.querySelector('button');
    const keyEvent = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
    });

    expect(button.dispatchEvent(keyEvent)).toBe(true);
    // Browsers dispatch the click after the native button key sequence.
    button.click();
    hostFixture.detectChanges();

    expect(hostFixture.componentInstance.actions).toBe(1);
    expect(hostFixture.componentInstance.pressed).toBe(true);
  });

  it('connects pointer feedback and removes it during cleanup', () => {
    fixture.componentRef.setInput('label', 'Pointer action');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    const pointerDown = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 4,
      clientY: 4,
    });
    Object.defineProperty(pointerDown, 'pointerType', { value: 'mouse' });
    Object.defineProperty(pointerDown, 'isPrimary', { value: true });

    button.dispatchEvent(pointerDown);
    const ripple = button.querySelector('[data-udixio-ripple]');
    expect(ripple).not.toBeNull();

    fixture.destroy();
    expect(ripple?.isConnected).toBe(false);
  });

  it('forwards the disclosure state to the native button', () => {
    const hostFixture = TestBed.createComponent(DisclosureButtonHost);
    hostFixture.detectChanges();

    const button: HTMLButtonElement =
      hostFixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-controls')).toBe('details-panel');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    hostFixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('forwards accessible link attributes to the interactive element', () => {
    const hostFixture = TestBed.createComponent(AccessibleLinkButtonHost);
    hostFixture.detectChanges();

    const link: HTMLAnchorElement =
      hostFixture.nativeElement.querySelector('a');
    expect(link.getAttribute('aria-label')).toBe('Documentation link');
    expect(link.getAttribute('aria-describedby')).toBe('button-help');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noreferrer');
    expect(link.tabIndex).toBe(2);
  });

  it('uses logical icon positions while preserving physical aliases', () => {
    fixture.componentRef.setInput('label', 'Add');
    fixture.componentRef.setInput(
      'icon',
      '<svg viewBox="0 0 24 24"><path d="M12 5v14" /></svg>',
    );
    fixture.componentRef.setInput('iconPosition', 'start');
    fixture.detectChanges();

    let label: HTMLElement = fixture.nativeElement.querySelector('.label');
    expect(label.previousElementSibling?.tagName.toLowerCase()).toBe(
      'udx-icon',
    );

    fixture.componentRef.setInput('iconPosition', 'right');
    fixture.detectChanges();
    label = fixture.nativeElement.querySelector('.label');
    expect(label.nextElementSibling?.tagName.toLowerCase()).toBe('udx-icon');
  });

  it('keeps text buttons in their layout box by default', () => {
    fixture.componentRef.setInput('label', 'Text');
    fixture.componentRef.setInput('variant', 'text');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.className).not.toContain('-mx-6');

    fixture.componentRef.setInput('edgeAligned', true);
    fixture.detectChanges();
    expect(button.className).toContain('-mx-6');

    fixture.componentRef.setInput('edgeAligned', false);
    fixture.detectChanges();
    expect(button.className).not.toContain('-mx-6');
  });

  it('supports intent-based shape feedback', () => {
    fixture.componentRef.setInput('label', 'Static shape');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('defaultPressed', true);
    fixture.componentRef.setInput('shapeFeedback', 'none');
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.style.borderRadius).toBe('40px');
    expect(button.className).toContain('rounded-[40px]');
  });

  it('provides a durable focus-visible indicator and 48px touch target', () => {
    fixture.componentRef.setInput('label', 'Focus');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');

    expect(button.className).toContain('focus-visible:outline-2');
    expect(button.className).toContain('focus-visible:outline-offset-2');
    const touchTarget = button.querySelector('.touch-target');
    expect(touchTarget?.className).toContain('h-12');
    expect(touchTarget?.className).toContain('min-w-12');
  });

  it('renders links and makes blocked links inert', () => {
    fixture.componentRef.setInput('label', 'Documentation');
    fixture.componentRef.setInput('href', '/docs');
    fixture.detectChanges();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toBe('/docs');

    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(link.getAttribute('href')).toBeNull();
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.tabIndex).toBe(-1);
  });

  it('exposes semantic and external state to className functions', () => {
    fixture.componentRef.setInput('variant', 'tonal');
    fixture.componentRef.setInput('toggleable', true);
    fixture.componentRef.setInput('defaultPressed', true);
    fixture.componentRef.setInput(
      'classes',
      (state: { variant?: string; isPressed?: boolean }) => ({
        button: `v-${state.variant} p-${state.isPressed}`,
      }),
    );
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.className).toContain('v-tonal');
    expect(button.className).toContain('p-true');
  });

  it('has no automated accessibility violations', async () => {
    fixture.componentRef.setInput('label', 'Accessible button');
    fixture.detectChanges();

    const results = await axe(fixture.nativeElement);
    expect(results).toHaveNoViolations();
  });

  it('routes the native class attribute to the root button, not the host', () => {
    fixture.componentRef.setInput('class', 'mt-4');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.className).toContain('mt-4');
  });

  it('lets a class string override a style default on the root through twMerge', () => {
    fixture.componentRef.setInput('variant', 'filled'); // default sets bg-primary
    fixture.componentRef.setInput('class', 'bg-secondary');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.className).toContain('bg-secondary');
    expect(button.className).not.toContain('bg-primary ');
    expect(button.className).not.toMatch(/bg-primary$/);
  });

  it('applies a static element object to the named element only', () => {
    fixture.componentRef.setInput('classes', { label: 'uppercase' });
    fixture.componentRef.setInput('label', 'Save');
    fixture.detectChanges();
    const label: HTMLElement = fixture.nativeElement.querySelector('.label');
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(label.className).toContain('uppercase');
    expect(button.className).not.toContain('uppercase');
  });

  it('gives the class string precedence over the classes object on the root', () => {
    fixture.componentRef.setInput('classes', { button: 'bg-tertiary' });
    fixture.componentRef.setInput('class', 'bg-secondary');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.className).toContain('bg-secondary');
    expect(button.className).not.toContain('bg-tertiary');
  });

  it('keeps the focus and its tab stop while it loads', () => {
    fixture.componentRef.setInput('label', 'Save');
    fixture.detectChanges();
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    document.body.append(fixture.nativeElement);
    button.focus();

    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.tabIndex).toBe(0);
    expect(document.activeElement).toBe(button);

    fixture.componentRef.setInput('loading', false);
    fixture.detectChanges();
    expect(button.hasAttribute('aria-disabled')).toBe(false);
  });

  it('does not submit its form while it loads', () => {
    fixture.componentRef.setInput('label', 'Save');
    fixture.componentRef.setInput('type', 'submit');
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    const form = document.createElement('form');
    const onSubmit = jest.fn((event: Event) => event.preventDefault());
    form.addEventListener('submit', onSubmit);
    form.append(fixture.nativeElement);
    document.body.append(form);

    fixture.nativeElement.querySelector('button').click();

    expect(onSubmit).not.toHaveBeenCalled();
    form.remove();
  });
});

describe('Button class alias', () => {
  it('forwards static and bound class to the root button', () => {
    const f = TestBed.createComponent(ClassAliasHost);
    f.detectChanges();
    const tokens = (): string[] =>
      f.nativeElement.querySelector('button').className.split(/\s+/);
    expect(tokens()).toContain('mt-4');
    expect(tokens()).toContain('shadow-1');
    f.componentInstance.extra.set('shadow-2');
    f.detectChanges();
    expect(tokens()).toContain('shadow-2');
    expect(tokens()).not.toContain('shadow-1');
  });
});

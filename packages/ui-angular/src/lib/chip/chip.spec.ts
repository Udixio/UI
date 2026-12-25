import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Chip } from './chip';

describe('Chip', () => {
  let fixture: ComponentFixture<Chip>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Chip] }).compileComponents();
    fixture = TestBed.createComponent(Chip);
    fixture.componentRef.setInput('label', 'Filter');
  });

  it('owns an explicit uncontrolled selected state', () => {
    fixture.componentRef.setInput('defaultSelected', false);
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-pressed')).toBe('false');

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('makes room for the check of a selected chip as for an icon', () => {
    fixture.componentRef.setInput('defaultSelected', true);
    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('button');
    expect(button.classList).toContain('ps-2');

    button.click();
    fixture.detectChanges();
    expect(button.classList).not.toContain('ps-2');
  });

  it('does not expose pressed semantics for an action-only chip', () => {
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('button').hasAttribute('aria-pressed'),
    ).toBe(false);
  });

  it('is the only element of a chip that cannot be removed', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('button')).toHaveLength(1);
    expect(fixture.nativeElement.firstElementChild.tagName).toBe('BUTTON');
  });

  it('asks for its removal with a button named after it, beside the chip and out of the tab order', () => {
    const removals: void[] = [];
    const clicks: Event[] = [];
    fixture.componentInstance.remove.subscribe((event) => removals.push(event));
    fixture.nativeElement.addEventListener('click', (event: Event) =>
      clicks.push(event),
    );
    fixture.componentRef.setInput('removable', true);
    fixture.componentRef.setInput('defaultSelected', false);
    fixture.detectChanges();

    const [chip, remove]: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    );
    expect(remove.getAttribute('aria-label')).toBe('Remove Filter');
    expect(chip.contains(remove)).toBe(false);
    expect(remove.tabIndex).toBe(-1);

    remove.click();
    fixture.detectChanges();
    expect(removals).toHaveLength(1);
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    expect(clicks).toHaveLength(0);

    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    remove.click();
    expect(removals).toHaveLength(1);
  });

  it('keeps its element, without its remove button, while it is edited', () => {
    fixture.componentRef.setInput('removable', true);
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();
    const chip = fixture.nativeElement.querySelector('button');

    fixture.componentRef.setInput('editing', true);
    fixture.detectChanges();
    expect(
      Array.from(fixture.nativeElement.querySelectorAll('button')),
    ).toEqual([chip]);
  });

  it('applies Material label-large typography to the label', () => {
    fixture.detectChanges();

    const label: HTMLSpanElement = Array.from<HTMLSpanElement>(
      fixture.nativeElement.querySelectorAll('span'),
    ).find((span) => span.textContent === 'Filter')!;
    expect(label).toBeTruthy();
    expect(label.className).toContain('text-label-large');
  });

  it('uses the shared Udixio selected icon and state-layer color', () => {
    fixture.componentRef.setInput(
      'icon',
      '<svg viewBox="0 0 24 24"><path d="M1 1" /></svg>',
    );
    fixture.componentRef.setInput('selected', true);
    fixture.detectChanges();

    const state = fixture.componentInstance as unknown as {
      stateColor: () => string;
      resolvedIcon: () => unknown;
    };
    expect(state.stateColor()).toBe(
      'on-secondary-container',
    );
    expect(state.resolvedIcon()).not.toBe(
      fixture.componentInstance.icon(),
    );
  });

  // React's chip transitions its selection colour on both the button and the
  // state layer; Angular's snapped, because the prop lived only on the React
  // adapter and never reached the shared contract.
  it('transitions its selection colour by default, like the React adapter', () => {
    fixture.detectChanges();

    const button: HTMLElement =
      fixture.nativeElement.querySelector('button, a');
    expect(button.style.transition).toContain('background-color calc(var(--udx-motion-spring-default-effects-duration');
    expect(button.style.transition).not.toContain('all ');
  });

  it('honours a caller motion timing', () => {
    fixture.componentRef.setInput('motion', {
      timing: { duration: 'duration.long1', easing: 'easing.standard' },
    });
    fixture.detectChanges();

    const button: HTMLElement =
      fixture.nativeElement.querySelector('button, a');
    expect(button.style.transition).toContain('padding calc(450ms * var(--udx-motion-scale, 1)) cubic-bezier(0.2, 0, 0, 1)');
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Chips } from './chips';

/** The chips themselves, without the button that follows a removable one. */
const CHIPS = '[role=listitem] button:first-of-type';

describe('Chips', () => {
  let fixture: ComponentFixture<Chips>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Chips],
    }).compileComponents();
    fixture = TestBed.createComponent(Chips);
    fixture.componentRef.setInput('label', 'Filters');
    fixture.componentRef.setInput('items', [
      { id: 'a', label: 'Action' },
      { id: 'b', label: 'Filter', selected: false },
    ]);
  });

  it('renders a labelled list without assigning selection to action items', () => {
    fixture.detectChanges();
    const buttons: HTMLButtonElement[] = [
      ...fixture.nativeElement.querySelectorAll(CHIPS),
    ];

    expect(
      fixture.nativeElement
        .querySelector('[role=list]')
        .getAttribute('aria-label'),
    ).toBe('Filters');
    expect(buttons[0].hasAttribute('aria-pressed')).toBe(false);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('false');
  });

  it('draws a chip without a variant as an outlined chip', () => {
    fixture.componentRef.setInput('items', [
      { id: 'a', label: 'Default' },
      { id: 'b', label: 'Outlined', variant: 'outlined' },
      { id: 'c', label: 'Elevated', variant: 'elevated' },
    ]);
    fixture.detectChanges();
    const [byDefault, outlined, elevated]: HTMLButtonElement[] = [
      ...fixture.nativeElement.querySelectorAll(CHIPS),
    ];

    expect(byDefault.classList).toContain('border-outline-variant');
    expect(byDefault.className).toBe(outlined.className);
    expect(byDefault.className).not.toBe(elevated.className);
  });

  it('adds the text of its field with Enter, or as the field is left', () => {
    fixture.componentRef.setInput('items', [{ id: 'a', label: 'Ada' }]);
    const changes: unknown[] = [];
    fixture.componentInstance.itemsChange.subscribe((items) =>
      changes.push(items),
    );
    fixture.detectChanges();
    const field: HTMLInputElement =
      fixture.nativeElement.querySelector('input');
    expect(field.getAttribute('aria-label')).toBe('Add to Filters');

    field.value = ' Grace ';
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(field.value).toBe('');
    field.value = 'Bob';
    field.dispatchEvent(new Event('blur'));
    expect(changes).toEqual([
      [{ id: 'a', label: 'Ada' }, { label: 'Grace' }],
      [{ id: 'a', label: 'Ada' }, { label: 'Bob' }],
    ]);
  });
});

import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Radio } from './radio';
import { RadioGroup } from './radio-group';

expect.extend(toHaveNoViolations);

@Component({
  selector: 'udx-test-options',
  standalone: true,
  imports: [Radio],
  template: `
    <div>
      <udx-radio id="home" value="home" /><label for="home">Home</label>
    </div>
    <div>
      <udx-radio id="pickup" value="pickup" /><label for="pickup"
        >Pickup point</label
      >
    </div>
    <div>
      <udx-radio id="locker" value="locker" disabled /><label for="locker"
        >Locker</label
      >
    </div>
  `,
})
class DeliveryOptions {}

@Component({
  standalone: true,
  imports: [DeliveryOptions, RadioGroup],
  template: `
    <form>
      <udx-radio-group
        aria-label="Delivery"
        name="delivery"
        class="flex-row"
        [defaultValue]="initial()"
        [disabled]="disabled()"
        [required]="required()"
        [invalid]="required()"
        (valueChange)="changes.push($event)"
        ><udx-test-options
      /></udx-radio-group>
    </form>
  `,
})
class Uncontrolled {
  readonly initial = signal<string | null>(null);
  readonly disabled = signal(false);
  readonly required = signal(false);
  readonly changes: string[] = [];
}

@Component({
  standalone: true,
  imports: [DeliveryOptions, RadioGroup],
  template: `<udx-radio-group aria-label="Delivery" [(value)]="value"
    ><udx-test-options
  /></udx-radio-group>`,
})
class TwoWay {
  readonly value = signal<string | null>('home');
}

@Component({
  standalone: true,
  imports: [DeliveryOptions, RadioGroup],
  template: `<udx-radio-group
    aria-label="Delivery"
    value="home"
    (valueChange)="changes.push($event)"
    ><udx-test-options
  /></udx-radio-group>`,
})
class Refusing {
  readonly changes: string[] = [];
}

@Component({
  standalone: true,
  imports: [Radio],
  template: `<udx-radio value="alone" />`,
})
class Alone {}

const radios = (fixture: ComponentFixture<unknown>) =>
  Array.from<HTMLInputElement>(
    fixture.nativeElement.querySelectorAll('input[type="radio"]'),
  );
const checked = (fixture: ComponentFixture<unknown>) =>
  radios(fixture)
    .filter((radio) => radio.checked)
    .map((radio) => radio.value);
const group = (fixture: ComponentFixture<unknown>): HTMLElement =>
  fixture.nativeElement.querySelector('[role="radiogroup"]');

describe('RadioGroup (Angular, consuming @udixio/core)', () => {
  it('starts with nothing selected and owns the value it takes', () => {
    const fixture = TestBed.createComponent(Uncontrolled);
    fixture.detectChanges();
    expect(checked(fixture)).toEqual([]);

    const [home, pickup] = radios(fixture);
    home.click();
    fixture.detectChanges();
    expect(checked(fixture)).toEqual(['home']);
    pickup.click();
    fixture.detectChanges();
    expect(checked(fixture)).toEqual(['pickup']);
    expect(fixture.componentInstance.changes).toEqual(['home', 'pickup']);
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    expect(new FormData(form).get('delivery')).toBe('pickup');
  });

  it('starts from its default value and does not emit for the option already selected', () => {
    const fixture = TestBed.createComponent(Uncontrolled);
    fixture.componentInstance.initial.set('pickup');
    fixture.detectChanges();
    expect(checked(fixture)).toEqual(['pickup']);
    radios(fixture)[1].click();
    expect(fixture.componentInstance.changes).toEqual([]);
  });

  it('keeps the value of an owner that refuses the change', () => {
    const fixture = TestBed.createComponent(Refusing);
    fixture.detectChanges();
    radios(fixture)[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.changes).toEqual(['pickup']);
    expect(checked(fixture)).toEqual(['home']);
  });

  it('binds its value both ways', () => {
    const fixture = TestBed.createComponent(TwoWay);
    fixture.detectChanges();
    radios(fixture)[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe('pickup');
    expect(checked(fixture)).toEqual(['pickup']);

    fixture.componentInstance.value.set(null);
    fixture.detectChanges();
    expect(checked(fixture)).toEqual([]);
  });

  it('disables one option, or all of them', () => {
    const fixture = TestBed.createComponent(Uncontrolled);
    fixture.detectChanges();
    expect(radios(fixture).map(({ disabled }) => disabled)).toEqual([
      false,
      false,
      true,
    ]);
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    expect(radios(fixture).every(({ disabled }) => disabled)).toBe(true);
    expect(group(fixture).getAttribute('aria-disabled')).toBe('true');
  });

  it('requires an answer, says when it is invalid, and merges the classes of its host', () => {
    const fixture = TestBed.createComponent(Uncontrolled);
    fixture.componentInstance.required.set(true);
    fixture.detectChanges();
    expect(group(fixture).getAttribute('aria-required')).toBe('true');
    expect(group(fixture).getAttribute('aria-invalid')).toBe('true');
    expect(radios(fixture)[0].validity.valueMissing).toBe(true);
    expect(group(fixture).classList).toContain('flex-row');
    expect(group(fixture).classList).not.toContain('flex-col');
  });

  it('gives the id of an option to its native input only', () => {
    const fixture = TestBed.createComponent(Uncontrolled);
    fixture.detectChanges();
    const holders = fixture.nativeElement.querySelectorAll('#home');
    expect(holders).toHaveLength(1);
    expect(holders[0]).toBe(radios(fixture)[0]);
    fixture.nativeElement.querySelector('label[for="pickup"]').click();
    expect(checked(fixture)).toEqual(['pickup']);
  });

  it('says that a radio needs a group', () => {
    expect(() => TestBed.createComponent(Alone).detectChanges()).toThrow(
      /udx-radio-group/,
    );
  });

  it('has no accessibility violations', async () => {
    const fixture = TestBed.createComponent(Uncontrolled);
    fixture.componentInstance.required.set(true);
    fixture.detectChanges();
    expect(await axe(fixture.nativeElement)).toHaveNoViolations();
  });
});

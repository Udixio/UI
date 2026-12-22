import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Select } from './select';

expect.extend(toHaveNoViolations);

const countries = [
  { value: 'be', label: 'Belgium' },
  { value: 'fr', label: 'France' },
  { value: 'gr', label: 'Greece', disabled: true },
  { value: 'it', label: 'Italy' },
];

@Component({
  standalone: true,
  imports: [Select],
  template: `
    <form>
      <udx-select
        id="country"
        label="Country"
        name="country"
        class="w-60"
        [options]="options"
        [defaultValue]="initial()"
        [disabled]="disabled()"
        [required]="required()"
        [placeholder]="placeholder()"
        [supportingText]="supportingText()"
        [errorText]="errorText()"
        (valueChange)="changes.push($event)"
      />
    </form>
  `,
})
class Uncontrolled {
  readonly options = countries;
  readonly initial = signal<string | null>(null);
  readonly disabled = signal(false);
  readonly required = signal(false);
  readonly placeholder = signal<string | undefined>(undefined);
  readonly supportingText = signal<string | undefined>(undefined);
  readonly errorText = signal<string | undefined>(undefined);
  readonly changes: string[] = [];
}

@Component({
  standalone: true,
  imports: [Select],
  template: `<udx-select
    label="Country"
    [options]="options"
    [(value)]="value"
  />`,
})
class TwoWay {
  readonly options = countries;
  readonly value = signal<string | null>('fr');
}

@Component({
  standalone: true,
  imports: [Select],
  template: `<udx-select
    label="Country"
    [options]="options"
    value="fr"
    (valueChange)="changes.push($event)"
  />`,
})
class Refusing {
  readonly options = countries;
  readonly changes: string[] = [];
}

describe('Select (Angular, consuming @udixio/core)', () => {
  let fixture: ComponentFixture<unknown>;

  const render = async <T>(
    component: new () => T,
    prepare: (instance: T) => void = () => undefined,
  ): Promise<T> => {
    const created = TestBed.createComponent(component);
    fixture = created;
    document.body.append(fixture.nativeElement);
    prepare(created.componentInstance);
    await settle();
    return created.componentInstance;
  };
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const field = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('[role="combobox"]');
  const native = (): HTMLSelectElement =>
    fixture.nativeElement.querySelector('select');
  const list = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[role="listbox"]');
  const option = (name: string) =>
    Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('[role="option"]'),
    ).find((element) => element.textContent?.trim() === name) as HTMLElement;
  /** The list stays until the event that closed it has been handled. */
  const listRemoved = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  };
  const press = async (key: string) => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
    await settle();
  };
  const click = async (element: HTMLElement) => {
    element.click();
    await settle();
  };

  afterEach(() => fixture.destroy());

  it('shows the option it starts with, and no list', async () => {
    await render(Uncontrolled, ({ initial }) => initial.set('fr'));
    expect(field().textContent?.trim()).toBe('France');
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(native().value).toBe('fr');
    expect(list()).toBeNull();
  });

  it('opens its list on the selected option and takes the option chosen', async () => {
    const page = await render(Uncontrolled, ({ initial }) => initial.set('fr'));
    await click(field());
    expect(field().getAttribute('aria-expanded')).toBe('true');
    expect(field().getAttribute('aria-controls')).toBe(list()?.id);
    expect(option('France').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(option('France'));

    await click(option('Italy'));
    expect(page.changes).toEqual(['it']);
    expect(field().textContent?.trim()).toBe('Italy');
    expect(native().value).toBe('it');
    expect(document.activeElement).toBe(field());
    await listRemoved();
    expect(list()).toBeNull();
  });

  it('opens from the whole field', async () => {
    await render(Uncontrolled);
    const content = fixture.nativeElement.querySelector('.content');
    await click(content);
    expect(field().getAttribute('aria-expanded')).toBe('true');
    await click(content);
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  it.each([
    ['ArrowDown', 'Belgium'],
    ['End', 'Italy'],
    ['i', 'Italy'],
  ])('opens with %s from the keyboard', async (key, name) => {
    await render(Uncontrolled);
    field().focus();
    await press(key);
    expect(document.activeElement).toBe(option(name));
  });

  it('closes on Escape without a change', async () => {
    const page = await render(Uncontrolled);
    await click(field());
    await press('Escape');
    await listRemoved();
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(field());
    expect(page.changes).toEqual([]);
  });

  it('keeps the value of an owner that refuses the change, on the form control too', async () => {
    const page = await render(Refusing);
    await click(field());
    await click(option('Italy'));
    expect(field().textContent?.trim()).toBe('France');

    native().value = 'be';
    native().dispatchEvent(new Event('change'));
    await settle();
    expect(page.changes).toEqual(['it', 'be']);
    expect(field().textContent?.trim()).toBe('France');
    expect(native().value).toBe('fr');
  });

  it('binds its value both ways', async () => {
    const page = await render(TwoWay);
    await click(field());
    await click(option('Belgium'));
    expect(page.value()).toBe('be');
    expect(native().value).toBe('be');

    page.value.set(null);
    await settle();
    expect(field().textContent?.trim()).toBe('');
    expect(native().value).toBe('');
  });

  it('submits the value of its option, validates, and takes the browser autofill', async () => {
    const page = await render(Uncontrolled, ({ required }) =>
      required.set(true),
    );
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    expect(field().getAttribute('aria-required')).toBe('true');
    expect(form.checkValidity()).toBe(false);

    native().value = 'be';
    native().dispatchEvent(new Event('change'));
    await settle();
    expect(page.changes).toEqual(['be']);
    expect(field().textContent?.trim()).toBe('Belgium');
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('country')).toBe('be');
  });

  it('does not open nor submit when it is disabled', async () => {
    await render(Uncontrolled, ({ initial, disabled }) => {
      initial.set('fr');
      disabled.set(true);
    });
    expect(field().disabled).toBe(true);
    await click(fixture.nativeElement.querySelector('.content'));
    expect(list()).toBeNull();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    expect(new FormData(form).has('country')).toBe(false);
  });

  it('describes the field by its supporting text, which an error replaces', async () => {
    const page = await render(Uncontrolled, ({ supportingText }) =>
      supportingText.set('Where you live'),
    );
    const description = () =>
      document
        .getElementById(field().getAttribute('aria-describedby') as string)
        ?.textContent?.trim();
    expect(description()).toBe('Where you live');
    expect(field().hasAttribute('aria-invalid')).toBe(false);
    page.errorText.set('Choose a country');
    await settle();
    expect(description()).toBe('Choose a country');
    expect(field().getAttribute('aria-invalid')).toBe('true');
  });

  it('shows its placeholder once the label floats', async () => {
    await render(Uncontrolled, ({ placeholder }) => placeholder.set('Choose'));
    const value = () => field().firstElementChild as HTMLElement;
    expect(value().classList).toContain('invisible');
    await click(field());
    expect(value().textContent).toBe('Choose');
    expect(value().classList).not.toContain('invisible');
  });

  it('gives its id to the button only, and the classes of its host to its root', async () => {
    await render(Uncontrolled);
    const holders = fixture.nativeElement.querySelectorAll('#country');
    expect(Array.from(holders)).toEqual([field()]);
    expect(
      fixture.nativeElement.querySelector('udx-select').firstElementChild
        .classList,
    ).toContain('w-60');
  });

  it('has no accessibility violations, closed and open', async () => {
    await render(Uncontrolled, ({ initial, supportingText }) => {
      initial.set('fr');
      supportingText.set('Where you live');
    });
    expect(await axe(fixture.nativeElement)).toHaveNoViolations();
    await click(field());
    expect(await axe(fixture.nativeElement)).toHaveNoViolations();
  });
});

import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/svelte';
import { axe } from 'jest-axe';
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Select from './Select.svelte';
import Fixture from './select.fixture.svelte';

const country = {
  label: 'Country',
  options: [
    { value: 'be', label: 'Belgium' },
    { value: 'fr', label: 'France' },
    { value: 'gr', label: 'Greece', disabled: true },
    { value: 'it', label: 'Italy' },
  ],
};
const field = () => screen.getByRole('combobox', { name: 'Country' });
const list = () => screen.queryByRole('listbox', { name: 'Country' });
const option = (name: string) => screen.getByRole('option', { name });
const native = () => document.querySelector('select') as HTMLSelectElement;
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement as Element, { key });

describe('Select', () => {
  afterEach(() => cleanup());

  it('shows the option it starts with, and no list', () => {
    render(Select, { props: { ...country, defaultValue: 'fr' } });
    expect(field()).toHaveTextContent('France');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(native()).toHaveValue('fr');
    expect(list()).not.toBeInTheDocument();
  });

  it('opens its list on the selected option and takes the option chosen', async () => {
    const onValueChange = vi.fn();
    render(Select, {
      props: { ...country, defaultValue: 'fr', onValueChange },
    });
    await fireEvent.click(field());
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveAttribute('aria-controls', list()?.id);
    expect(option('France')).toHaveAttribute('aria-selected', 'true');
    expect(option('France')).toHaveFocus();

    await fireEvent.click(option('Italy'));
    expect(onValueChange.mock.calls).toEqual([['it']]);
    expect(field()).toHaveTextContent('Italy');
    expect(native()).toHaveValue('it');
    expect(field()).toHaveFocus();
    await waitFor(() => expect(list()).not.toBeInTheDocument());
  });

  it('opens from the whole field, and closes from it', async () => {
    render(Select, { props: country });
    const content = document.querySelector('.content') as HTMLElement;
    await fireEvent.click(content);
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    await fireEvent.click(content);
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['ArrowDown', 'Belgium'],
    ['End', 'Italy'],
    ['i', 'Italy'],
  ])('opens with %s from the keyboard', async (key, name) => {
    render(Select, { props: country });
    field().focus();
    await press(key);
    expect(option(name)).toHaveFocus();
  });

  it('closes on Escape without a change', async () => {
    const onValueChange = vi.fn();
    render(Select, { props: { ...country, onValueChange } });
    await fireEvent.click(field());
    await press('Escape');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('binds its value both ways', async () => {
    const { component } = render(Fixture, {
      props: { ...country, initialValue: 'fr' },
    });
    await fireEvent.click(field());
    await fireEvent.click(option('Belgium'));
    expect(component.readValue()).toBe('be');
    expect(native()).toHaveValue('be');

    component.writeValue(null);
    await tick();
    expect(field()).toHaveTextContent('');
    expect(native()).toHaveValue('');
  });

  it('keeps the value of an owner that refuses the change, on the form control too', async () => {
    const { component } = render(Fixture, {
      props: {
        ...country,
        mode: 'function-binding',
        initialValue: 'fr',
        accept: () => false,
      },
    });
    await fireEvent.click(field());
    await fireEvent.click(option('Italy'));
    expect(field()).toHaveTextContent('France');
    await fireEvent.change(native(), { target: { value: 'be' } });
    expect(component.readValue()).toBe('fr');
    expect(native()).toHaveValue('fr');
  });

  it('submits the value of its option, validates, and takes the browser autofill', async () => {
    const onValueChange = vi.fn();
    const form = document.createElement('form');
    document.body.append(form);
    render(Select, {
      target: form,
      props: { ...country, name: 'country', required: true, onValueChange },
    });
    expect(field()).toBeRequired();
    expect(form.checkValidity()).toBe(false);

    await fireEvent.change(native(), { target: { value: 'be' } });
    expect(onValueChange.mock.calls).toEqual([['be']]);
    expect(field()).toHaveTextContent('Belgium');
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('country')).toBe('be');
    form.remove();
  });

  it('does not open nor submit when it is disabled', async () => {
    const form = document.createElement('form');
    document.body.append(form);
    render(Select, {
      target: form,
      props: {
        ...country,
        name: 'country',
        defaultValue: 'fr',
        disabled: true,
      },
    });
    expect(field()).toBeDisabled();
    await fireEvent.click(document.querySelector('.content') as HTMLElement);
    expect(list()).not.toBeInTheDocument();
    expect(new FormData(form).has('country')).toBe(false);
    form.remove();
  });

  it('describes the field by its supporting text, which an error replaces', async () => {
    const { rerender } = render(Select, {
      props: { ...country, supportingText: 'Where you live' },
    });
    expect(field()).toHaveAccessibleDescription('Where you live');
    expect(field()).toBeValid();
    await rerender({ errorText: 'Choose a country' });
    expect(field()).toHaveAccessibleDescription('Choose a country');
    expect(field()).toBeInvalid();
  });

  it('shows its placeholder once the label floats', async () => {
    render(Select, { props: { ...country, placeholder: 'Choose' } });
    expect(screen.getByText('Choose')).toHaveClass('invisible');
    await fireEvent.click(field());
    expect(screen.getByText('Choose')).not.toHaveClass('invisible');
  });

  it('passes native attributes to the button, classes to the root', () => {
    const { container } = render(Select, {
      props: { ...country, 'data-testid': 'button', class: 'w-60' },
    });
    expect(screen.getByTestId('button')).toBe(field());
    expect(container.querySelector('.select')).toHaveClass('w-60');
  });

  it('has no accessibility violations, closed and open', async () => {
    const { container } = render(Select, {
      props: {
        ...country,
        defaultValue: 'fr',
        required: true,
        supportingText: 'Where you live',
      },
    });
    expect((await axe(container)).violations).toEqual([]);
    await fireEvent.click(field());
    expect((await axe(container)).violations).toEqual([]);
  });
});

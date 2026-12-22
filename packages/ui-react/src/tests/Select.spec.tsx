import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { vi } from 'vitest';
import { Select } from '../lib/index.js';

expect.extend(toHaveNoViolations);

const options = [
  { value: 'be', label: 'Belgium' },
  { value: 'fr', label: 'France' },
  { value: 'gr', label: 'Greece', disabled: true },
  { value: 'it', label: 'Italy' },
];

const Country = (props: Partial<React.ComponentProps<typeof Select>>) => (
  <Select label="Country" options={options} {...props} />
);
const field = () => screen.getByRole('combobox', { name: 'Country' });
const list = () => screen.queryByRole('listbox', { name: 'Country' });
const option = (name: string) => screen.getByRole('option', { name });
const pressed = (key: string) =>
  fireEvent.keyDown(document.activeElement as Element, { key });

describe('Select', () => {
  it('shows the option it starts with, and no list', () => {
    render(<Country defaultValue="fr" />);
    expect(field()).toHaveTextContent('France');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(list()).not.toBeInTheDocument();
  });

  it('opens its list on the selected option and takes the option chosen', async () => {
    const onValueChange = vi.fn();
    render(<Country defaultValue="fr" onValueChange={onValueChange} />);
    fireEvent.click(field());
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(option('France')).toHaveAttribute('aria-selected', 'true');
    expect(option('France')).toHaveFocus();

    fireEvent.click(option('Italy'));
    expect(onValueChange.mock.calls).toEqual([['it']]);
    expect(field()).toHaveTextContent('Italy');
    expect(field()).toHaveFocus();
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(list()).not.toBeInTheDocument());
  });

  it('opens from the whole field, and closes from it', () => {
    render(<Country />);
    const content = document.querySelector('.content') as HTMLElement;
    fireEvent.click(content);
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(content);
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['ArrowDown', 'Belgium'],
    ['End', 'Italy'],
    ['i', 'Italy'],
  ])('opens with %s from the keyboard', (key, name) => {
    render(<Country />);
    field().focus();
    pressed(key);
    expect(option(name)).toHaveFocus();
  });

  it('moves among the options with the arrow keys, over the disabled ones', () => {
    render(<Country defaultValue="fr" />);
    field().focus();
    pressed('ArrowDown');
    pressed('ArrowDown');
    expect(option('Italy')).toHaveFocus();
    expect(option('Greece')).toBeDisabled();
  });

  it('closes on Escape without a change', () => {
    const onValueChange = vi.fn();
    render(<Country onValueChange={onValueChange} />);
    fireEvent.click(field());
    pressed('Escape');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(field()).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('does not emit for the option already selected', () => {
    const onValueChange = vi.fn();
    render(<Country defaultValue="fr" onValueChange={onValueChange} />);
    fireEvent.click(field());
    fireEvent.click(option('France'));
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps the value of an owner that refuses the change', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <Country value="fr" onValueChange={onValueChange} />,
    );
    fireEvent.click(field());
    fireEvent.click(option('Italy'));
    expect(onValueChange.mock.calls).toEqual([['it']]);
    expect(field()).toHaveTextContent('France');

    rerender(<Country value={null} onValueChange={onValueChange} />);
    expect(field()).not.toHaveTextContent('France');
  });

  it('submits the value of its option, validates, and takes the browser autofill', () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <Country name="country" required onValueChange={onValueChange} />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(field()).toBeRequired();
    expect(form.checkValidity()).toBe(false);

    fireEvent.change(form.elements.namedItem('country') as Element, {
      target: { value: 'be' },
    });
    expect(onValueChange.mock.calls).toEqual([['be']]);
    expect(field()).toHaveTextContent('Belgium');
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('country')).toBe('be');
  });

  it('does not open nor submit when it is disabled', () => {
    render(
      <form data-testid="form">
        <Country name="country" defaultValue="fr" disabled />
      </form>,
    );
    expect(field()).toBeDisabled();
    fireEvent.click(document.querySelector('.content') as HTMLElement);
    expect(list()).not.toBeInTheDocument();
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(new FormData(form).has('country')).toBe(false);
  });

  it('describes the field by its supporting text, which an error replaces', () => {
    const { rerender } = render(<Country supportingText="Where you live" />);
    expect(field()).toHaveAccessibleDescription('Where you live');
    expect(field()).toBeValid();
    rerender(
      <Country supportingText="Where you live" errorText="Choose a country" />,
    );
    expect(field()).toHaveAccessibleDescription('Choose a country');
    expect(field()).toBeInvalid();
  });

  it('shows its placeholder once the label floats', () => {
    render(<Country placeholder="Choose" />);
    expect(screen.getByText('Choose')).toHaveClass('invisible');
    fireEvent.click(field());
    expect(screen.getByText('Choose')).not.toHaveClass('invisible');
  });

  it('passes native attributes and its ref to the button, classes to the root', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const { container } = render(
      <Country ref={ref} data-testid="button" className="w-60" />,
    );
    expect(ref.current).toBe(screen.getByTestId('button'));
    expect(ref.current).toBe(field());
    expect(container.firstElementChild).toHaveClass('w-60');
  });

  it('works in strict mode', async () => {
    render(
      <React.StrictMode>
        <Country />
      </React.StrictMode>,
    );
    fireEvent.click(field());
    fireEvent.click(option('Italy'));
    expect(field()).toHaveTextContent('Italy');
    await waitFor(() => expect(list()).not.toBeInTheDocument());
  });

  it('has no accessibility violations, closed and open', async () => {
    const { container } = render(
      <Country
        defaultValue="fr"
        required
        name="country"
        supportingText="Where you live"
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(field());
    expect(await axe(container)).toHaveNoViolations();
  });
});

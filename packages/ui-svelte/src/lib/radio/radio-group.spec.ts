import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { axe } from 'jest-axe';
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Radio from './Radio.svelte';
import Fixture from './radio-group.fixture.svelte';

const radio = (name: string) =>
  screen.getByRole<HTMLInputElement>('radio', { name });
const checked = () =>
  screen
    .getAllByRole<HTMLInputElement>('radio')
    .filter((option) => option.checked)
    .map((option) => option.value);

describe('RadioGroup', () => {
  afterEach(() => cleanup());

  it('starts with nothing selected and owns the value it takes', async () => {
    const onValueChange = vi.fn();
    render(Fixture, { props: { onValueChange } });
    expect(checked()).toEqual([]);

    await fireEvent.click(radio('Home'));
    expect(checked()).toEqual(['home']);
    await fireEvent.click(radio('Pickup point'));
    expect(checked()).toEqual(['pickup']);
    expect(onValueChange.mock.calls).toEqual([['home'], ['pickup']]);
  });

  it('starts from its default value and does not emit for the option already selected', async () => {
    const onValueChange = vi.fn();
    render(Fixture, { props: { initialValue: 'pickup', onValueChange } });
    expect(checked()).toEqual(['pickup']);
    await fireEvent.click(radio('Pickup point'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('binds its value both ways', async () => {
    const { component } = render(Fixture, {
      props: { mode: 'bind', initialValue: 'home' },
    });
    await fireEvent.click(radio('Pickup point'));
    expect(component.readValue()).toBe('pickup');
    expect(checked()).toEqual(['pickup']);

    component.writeValue(null);
    await tick();
    expect(checked()).toEqual([]);
  });

  it('keeps the value of an owner that refuses the change', async () => {
    const { component } = render(Fixture, {
      props: {
        mode: 'function-binding',
        initialValue: 'home',
        accept: () => false,
      },
    });
    await fireEvent.click(radio('Pickup point'));
    expect(component.readValue()).toBe('home');
    expect(checked()).toEqual(['home']);
  });

  it('submits the selected value under its name', () => {
    const form = document.createElement('form');
    document.body.append(form);
    render(Fixture, {
      target: form,
      props: { name: 'delivery', initialValue: 'pickup' },
    });
    expect(new FormData(form).get('delivery')).toBe('pickup');
    form.remove();
  });

  it('disables one option, or all of them', async () => {
    const { rerender } = render(Fixture);
    expect(radio('Locker')).toBeDisabled();
    expect(radio('Home')).toBeEnabled();
    await rerender({ disabled: true });
    expect(radio('Home')).toBeDisabled();
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('requires an answer, says when it is invalid, and merges its classes', () => {
    render(Fixture, {
      props: { required: true, invalid: true, class: 'flex-row' },
    });
    const group = screen.getByRole('radiogroup', { name: 'Delivery' });
    expect(group).toBeRequired();
    expect(group).toBeInvalid();
    expect(radio('Home').validity.valueMissing).toBe(true);
    expect(group).toHaveClass('flex-row');
    expect(group).not.toHaveClass('flex-col');
  });

  it('says that a radio needs a group', () => {
    expect(() => render(Radio, { props: { value: 'alone' } })).toThrow(
      /RadioGroup/,
    );
  });

  it('has no accessibility violations', async () => {
    const { container } = render(Fixture, {
      props: { initialValue: 'home', required: true, invalid: true },
    });
    expect((await axe(container)).violations).toEqual([]);
  });
});

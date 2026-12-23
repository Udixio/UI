import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { vi } from 'vitest';
import { Radio, RadioGroup } from '../lib/index.js';

expect.extend(toHaveNoViolations);

const Delivery = (props: React.ComponentProps<typeof RadioGroup>) => (
  <RadioGroup aria-label="Delivery" {...props}>
    <div>
      <Radio id="home" value="home" />
      <label htmlFor="home">Home</label>
    </div>
    <div>
      <Radio id="pickup" value="pickup" />
      <label htmlFor="pickup">Pickup point</label>
    </div>
    <div>
      <Radio id="locker" value="locker" disabled />
      <label htmlFor="locker">Locker</label>
    </div>
  </RadioGroup>
);

const radio = (name: string) =>
  screen.getByRole<HTMLInputElement>('radio', { name });

describe('RadioGroup', () => {
  it('starts with nothing selected and owns the value it takes', () => {
    const onValueChange = vi.fn();
    render(<Delivery onValueChange={onValueChange} />);
    for (const option of screen.getAllByRole('radio')) {
      expect(option).not.toBeChecked();
    }

    fireEvent.click(radio('Home'));
    expect(radio('Home')).toBeChecked();
    fireEvent.click(radio('Pickup point'));
    expect(radio('Home')).not.toBeChecked();
    expect(radio('Pickup point')).toBeChecked();
    expect(onValueChange.mock.calls).toEqual([['home'], ['pickup']]);
  });

  it('starts from its default value and does not emit for the option already selected', () => {
    const onValueChange = vi.fn();
    render(<Delivery defaultValue="pickup" onValueChange={onValueChange} />);
    expect(radio('Pickup point')).toBeChecked();
    fireEvent.click(radio('Pickup point'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps the value of an owner that refuses the change', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <Delivery value="home" onValueChange={onValueChange} />,
    );
    fireEvent.click(radio('Pickup point'));
    expect(onValueChange.mock.calls).toEqual([['pickup']]);
    expect(radio('Home')).toBeChecked();
    expect(radio('Pickup point')).not.toBeChecked();

    rerender(<Delivery value={null} onValueChange={onValueChange} />);
    expect(radio('Home')).not.toBeChecked();
  });

  it('submits the selected value under its name', () => {
    render(
      <form data-testid="form">
        <Delivery name="delivery" defaultValue="pickup" />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(new FormData(form).get('delivery')).toBe('pickup');
  });

  it('gives two groups without a name separate choices', () => {
    render(
      <>
        <RadioGroup aria-label="Size" defaultValue="s">
          <Radio value="s" aria-label="Small" />
        </RadioGroup>
        <RadioGroup aria-label="Color" defaultValue="red">
          <Radio value="red" aria-label="Red" />
        </RadioGroup>
      </>,
    );
    expect(radio('Small')).toBeChecked();
    expect(radio('Red')).toBeChecked();
    expect(radio('Small').name).not.toBe(radio('Red').name);
  });

  it('disables one option, or all of them', () => {
    const { rerender } = render(<Delivery />);
    expect(radio('Locker')).toBeDisabled();
    expect(radio('Home')).toBeEnabled();

    rerender(<Delivery disabled />);
    expect(radio('Home')).toBeDisabled();
    expect(screen.getByRole('radiogroup')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('requires an answer, and says when it is invalid', () => {
    render(<Delivery required invalid />);
    const group = screen.getByRole('radiogroup', { name: 'Delivery' });
    expect(group).toBeRequired();
    expect(group).toBeInvalid();
    expect(radio('Home').validity.valueMissing).toBe(true);
    fireEvent.click(radio('Pickup point'));
    expect(radio('Home').validity.valueMissing).toBe(false);
  });

  it('passes native attributes, classes and refs to the group and to the options', () => {
    const groupRef = React.createRef<HTMLDivElement>();
    const radioRef = React.createRef<HTMLInputElement>();
    const onFocus = vi.fn();
    render(
      <RadioGroup
        ref={groupRef}
        aria-label="Size"
        data-testid="group"
        className="flex-row"
      >
        <Radio
          ref={radioRef}
          value="s"
          aria-label="Small"
          className={({ isChecked }) => ({
            radio: isChecked ? 'picked' : 'idle',
          })}
          onFocus={onFocus}
        />
      </RadioGroup>,
    );
    expect(groupRef.current).toBe(screen.getByTestId('group'));
    expect(groupRef.current).toHaveClass('flex-row');
    expect(groupRef.current).not.toHaveClass('flex-col');
    expect(radioRef.current).toBe(radio('Small'));
    expect(radioRef.current?.parentElement).toHaveClass('idle');

    fireEvent.focus(radio('Small'));
    expect(onFocus).toHaveBeenCalledTimes(1);
    fireEvent.click(radio('Small'));
    expect(radioRef.current?.parentElement).toHaveClass('picked');
  });

  it('says that a radio needs a group', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    expect(() => render(<Radio value="alone" />)).toThrow(/RadioGroup/);
    error.mockRestore();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <Delivery defaultValue="home" required invalid />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

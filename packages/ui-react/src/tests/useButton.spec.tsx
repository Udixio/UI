import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import { iAdd } from '@udixio/icons-rounded-400/add';
import {
  Icon,
  type ReactButtonProps,
  StateLayer,
  useButton,
} from '../lib/index.js';

/**
 * An app's own Button, as `udixio add button` lets it write one: the icon after the label and a badge of its own, over
 * the package's `useButton`.
 */
const AppButton = (props: ReactButtonProps & { badge?: string }) => {
  const { badge, ...buttonProps } = props;
  const button = useButton(buttonProps as ReactButtonProps);
  if (!button.hasVisibleLabel) return null;
  const content = (
    <>
      <StateLayer
        className={button.styles.stateLayer}
        colorName={button.stateLayer.colorName}
        shapeMotion={button.stateLayer.shapeMotion}
        stateClassName={'state-ripple-group-[button]'}
      />
      <span className={button.styles.label}>{button.content}</span>
      {button.icon && (
        <Icon icon={button.icon} className={button.styles.icon} />
      )}
      {badge && <span data-testid="badge">{badge}</span>}
    </>
  );
  return button.root.element === 'a' ? (
    <a {...button.root.props}>{content}</a>
  ) : (
    <button {...button.root.props}>{content}</button>
  );
};

describe('useButton in an app-owned template', () => {
  it('renders the parts in the order the template chooses', () => {
    render(<AppButton label="Add" icon={iAdd} badge="3" />);

    const button = screen.getByRole('button', { name: /Add/ });
    const parts = Array.from(button.children).map((child) =>
      child.matches('.label')
        ? 'label'
        : child.matches('.icon')
          ? 'icon'
          : (child.getAttribute('data-testid') ?? 'state-layer'),
    );
    expect(parts).toEqual(['state-layer', 'label', 'icon', 'badge']);
  });

  it('keeps the toggle contract: uncontrolled transition, aria-pressed and the notification', () => {
    const onPressedChange = vi.fn();
    render(
      <AppButton label="Bold" toggleable onPressedChange={onPressedChange} />,
    );
    const button = screen.getByRole('button', { name: 'Bold' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(onPressedChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('keeps the blocking rules: a loading button neither toggles nor calls onClick', () => {
    const onClick = vi.fn();
    render(<AppButton label="Save" toggleable loading onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Save' });

    fireEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
  });

  it('gives a link root an inert link when disabled', () => {
    render(<AppButton label="Docs" href="/docs" disabled />);
    const link = screen.getByText('Docs').closest('a');

    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');
  });

  it('exposes the resolved state to state-aware classes', () => {
    render(
      <AppButton
        label="Pin"
        toggleable
        defaultPressed
        className={({ isPressed }) => ({
          button: isPressed ? 'is-on' : 'is-off',
        })}
      />,
    );
    expect(screen.getByRole('button', { name: 'Pin' })).toHaveClass('is-on');
  });

  it('renders nothing without visible content, as Button does', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <AppButton {...({ label: '' } as ReactButtonProps)} />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

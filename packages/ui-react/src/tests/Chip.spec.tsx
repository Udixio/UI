import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { expect, vi } from 'vitest';
import { Chip } from '../lib/components/Chip';
import { LocaleProvider } from '../lib/locale';

describe('Chip', () => {
  it('owns uncontrolled selected state and exposes aria-pressed', () => {
    render(<Chip label="Filter" defaultSelected />);
    const chip = screen.getByRole('button', { name: 'Filter' });
    expect(chip).toHaveAttribute('aria-pressed', 'true'); fireEvent.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'false');
  });
  it('blocks disabled interaction', () => { const changed = vi.fn(); render(<Chip label="Filter" selected={false} onSelectedChange={changed} disabled />); fireEvent.click(screen.getByRole('button', { name: 'Filter' })); expect(changed).not.toHaveBeenCalled(); });
  it('forwards button-only native attributes to the action root', () => {
    render(<Chip label="Filter" form="filters" />);

    expect(screen.getByRole('button', { name: 'Filter' })).toHaveAttribute('form', 'filters');
  });
  it('takes its surface transition from its motion timing', () => {
    render(<Chip label="Filter" motion={{ timing: { duration: 'duration.long1', easing: 'easing.standard' } }} />);

    expect(screen.getByRole('button', { name: 'Filter' }).style.transition).toContain('padding calc(450ms * var(--udx-motion-scale, 1)) cubic-bezier(0.2, 0, 0, 1)');
  });
  it('applies Material label-large typography to the label', () => {
    render(<Chip label="Filter" />);
    expect(screen.getByText('Filter')).toHaveClass('text-label-large');
  });
  it('asks for its removal with a button beside the chip, out of the tab order', () => {
    const remove = vi.fn();
    const select = vi.fn();
    const parentClick = vi.fn();
    const chipOf = (disabled: boolean) => (
      <div onClick={parentClick}>
        <Chip label="Tag" onRemove={remove} onSelectedChange={select} disabled={disabled} />
      </div>
    );
    const { rerender } = render(chipOf(false));
    const button = screen.getByRole('button', { name: 'Remove Tag' });
    expect(screen.getByRole('button', { name: 'Tag' })).not.toContainElement(button);
    expect(button).toHaveAttribute('tabindex', '-1');
    fireEvent.click(button);
    expect(remove).toHaveBeenCalledOnce();
    expect(select).not.toHaveBeenCalled();
    expect(parentClick).not.toHaveBeenCalled();

    rerender(chipOf(true));
    expect(button).toBeDisabled();
  });
  it('names its remove button in the language of the page', () => {
    render(
      <LocaleProvider messages={{ chips: { remove: 'Retirer {label}' } }}>
        <Chip label="Tag" onRemove={vi.fn()} />
      </LocaleProvider>,
    );
    expect(screen.getByRole('button', { name: 'Retirer Tag' })).toBeInTheDocument();
  });
  it('keeps its element, without its remove button, while it is edited', () => {
    const props = { label: 'Tag', onRemove: vi.fn(), editable: true };
    const { rerender } = render(<Chip {...props} editing={false} />);
    const chip = screen.getByRole('button', { name: 'Tag' });
    rerender(<Chip {...props} editing />);
    expect(chip).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Tag' })).not.toBeInTheDocument();
  });
  it('is removed with the Delete key', () => {
    const remove = vi.fn();
    render(<Chip label="Tag" onRemove={remove} />);
    const chip = screen.getByRole('button', { name: 'Tag' });
    fireEvent.focus(chip);
    fireEvent.keyDown(chip, { key: 'Delete' });
    expect(remove).toHaveBeenCalledOnce();
  });
});

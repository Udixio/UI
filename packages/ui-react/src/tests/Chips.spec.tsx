import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import { Chips } from '../lib/components/Chips';

describe('Chips', () => {
  it('exposes only explicitly declared selection and removal capabilities', () => {
    const change = vi.fn();
    render(<Chips label="Filters" onItemsChange={change} items={[{ id: 'action', label: 'Action' }, { id: 'filter', label: 'Filter', selected: false }, { id: 'tag', label: 'Tag', removable: true }]} />);
    expect(screen.getByRole('list', { name: 'Filters' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Action' })).not.toHaveAttribute('aria-pressed');
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(change).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'filter', selected: true })]));
    const tag = screen.getByRole('button', { name: 'Tag' });
    fireEvent.focus(tag);
    fireEvent.keyDown(tag, { key: 'Delete' });
    expect(change).toHaveBeenCalledWith(expect.not.arrayContaining([expect.objectContaining({ id: 'tag' })]));
  });

  it('adds the text of its field with Enter, or as the field is left', () => {
    const change = vi.fn();
    render(<Chips label="Recipients" onItemsChange={change} items={[{ id: 'a', label: 'Ada' }]} />);
    const field = screen.getByRole('textbox', { name: 'Add to Recipients' });
    fireEvent.change(field, { target: { value: ' Grace ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(change).toHaveBeenLastCalledWith([{ id: 'a', label: 'Ada' }, { label: 'Grace' }]);
    expect(field).toHaveValue('');

    fireEvent.change(field, { target: { value: 'Bob' } });
    fireEvent.blur(field);
    expect(change).toHaveBeenLastCalledWith([{ id: 'a', label: 'Ada' }, { label: 'Bob' }]);
    expect(change).toHaveBeenCalledTimes(2);
  });

  it('leaves Enter to the form while its field is empty, and to the composition of a word', () => {
    const change = vi.fn();
    render(<Chips label="Recipients" onItemsChange={change} items={[]} />);
    const field = screen.getByRole('textbox', { name: 'Add to Recipients' });
    expect(fireEvent.keyDown(field, { key: 'Enter' })).toBe(true);
    fireEvent.change(field, { target: { value: 'Ada' } });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    expect(change).not.toHaveBeenCalled();
  });

  it('is not a field when nothing listens to its changes', () => {
    render(<Chips label="Tags" items={[{ id: 'a', label: 'Ada' }]} />);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

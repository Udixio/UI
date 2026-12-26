import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import Chip from './Chip.svelte';
import Fixture from './chip.fixture.svelte';

describe('Chip', () => {
  afterEach(cleanup);

  it('renders a native chip and toggles selection', async () => {
    const onSelectedChange = vi.fn();
    render(Chip, { props: { label: 'Filters', defaultSelected: false, onSelectedChange } });
    const button = screen.getByRole('button', { name: 'Filters' });
    await fireEvent.click(button);
    flushSync();
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(onSelectedChange).toHaveBeenCalledWith(true);
  });

  it('takes its surface transition from its motion timing', () => {
    render(Chip, { props: { label: 'Filter', motion: { timing: { duration: 'duration.long1', easing: 'easing.standard' } } } });

    expect(screen.getByRole('button', { name: 'Filter' }).style.transition).toContain('padding calc(450ms * var(--udx-motion-scale, 1)) cubic-bezier(0.2, 0, 0, 1)');
  });

  it('forwards button-only native attributes to the action root', () => {
    render(Chip, { props: { label: 'Filter', form: 'filters' } });

    expect(screen.getByRole('button', { name: 'Filter' })).toHaveAttribute('form', 'filters');
  });

  it('keeps a controlled selection when a function binding rejects it', async () => {
    const onSelectedChange = vi.fn();
    const { component } = render(Fixture, {
      props: { label: 'Filters', mode: 'function-binding', accept: () => false, onSelectedChange },
    });
    const button = screen.getByRole('button', { name: 'Filters' });
    await fireEvent.click(button);
    flushSync();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(component.readSelected()).toBe(false);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
  });

  it('renders a link and requests removal', async () => {
    const onRemove = vi.fn();
    render(Chip, { props: { label: 'Tag', href: '/tag', onRemove } });
    const link = screen.getByRole('link', { name: 'Tag' });
    expect(link).toHaveAttribute('href', '/tag');
    await fireEvent.click(screen.getByRole('button', { name: 'Remove Tag' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('asks for its removal with a button beside the chip, out of the tab order', async () => {
    const onRemove = vi.fn();
    const onSelectedChange = vi.fn();
    const { rerender } = render(Chip, { props: { label: 'Tag', onRemove, onSelectedChange } });
    const chip = screen.getByRole('button', { name: 'Tag' });
    const remove = screen.getByRole('button', { name: 'Remove Tag' });
    expect(chip).not.toContainElement(remove);
    expect(remove).toHaveAttribute('tabindex', '-1');
    await fireEvent.click(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onSelectedChange).not.toHaveBeenCalled();

    await rerender({ disabled: true });
    expect(remove).toBeDisabled();
  });

  it('keeps its element, without its remove button, while it is edited', async () => {
    const { rerender } = render(Chip, { props: { label: 'Tag', onRemove: vi.fn(), editable: true, editing: false } });
    const chip = screen.getByRole('button', { name: 'Tag' });
    await rerender({ editing: true });
    expect(chip).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Tag' })).toBeNull();
  });
});

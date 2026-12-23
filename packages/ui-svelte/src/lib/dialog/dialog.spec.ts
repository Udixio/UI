import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/svelte';
import { iDelete } from '@udixio/icons-rounded-400/delete';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'svelte';
import Dialog from './Dialog.svelte';
import Fixture from './dialog.fixture.svelte';

const openPage = async (props: ComponentProps<typeof Fixture> = {}) => {
  const result = render(Fixture, { props });
  const trigger = screen.getByRole('button', { name: 'Delete' });
  trigger.focus();
  await fireEvent.click(trigger);
  return { ...result, trigger };
};
const pressEscape = () => fireEvent.keyDown(document, { key: 'Escape' });
const scrim = () => document.querySelector('.overlay') as HTMLElement;
const expectGone = () =>
  waitFor(() =>
    expect(screen.queryByText('Delete the file?')).not.toBeInTheDocument(),
  );

describe('Dialog', () => {
  afterEach(() => {
    cleanup();
    expect(document.querySelector('.viewport')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('renders nothing while it is closed', () => {
    render(Dialog, { props: { title: 'Hidden' } });
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
  });

  it('moves a modal dialog to the body, named by its title and described by its supporting text', async () => {
    const { container } = await openPage({ class: 'w-90' });
    const dialog = screen.getByRole('dialog', { name: 'Delete the file?' });
    expect(container).not.toContainElement(dialog);
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('It cannot be restored.');
    expect(dialog).toHaveClass('w-90');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Delete the file?' }),
    ).toBeInTheDocument();
  });

  it('takes the page away while it is open, and gives it back with the focus', async () => {
    const { container, trigger } = await openPage();
    expect(container.inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(container.inert).toBe(false);
    expect(trigger).toHaveFocus();
    await expectGone();
  });

  it('gives the focus back to its trigger when its content asked for the focus', async () => {
    const { trigger } = await openPage({ focusedField: true });
    expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveFocus();
    await pressEscape();
    expect(trigger).toHaveFocus();
  });

  it.each([
    ['Escape', pressEscape],
    ['a press on the scrim', () => fireEvent.click(scrim())],
  ])('closes on %s', async (_, dismiss) => {
    const onOpenChange = vi.fn();
    const { component } = await openPage({ onOpenChange });
    await dismiss();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(component.readOpen()).toBe(false);
    await expectGone();
  });

  it('waits for one of its actions when it is not dismissible', async () => {
    const onOpenChange = vi.fn();
    await openPage({ onOpenChange, dismissible: false, role: 'alertdialog' });
    await pressEscape();
    await fireEvent.click(scrim());
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await expectGone();
  });

  it('stays open for an owner that refuses to close it', async () => {
    const { component } = await openPage({ accept: () => false });
    await pressEscape();
    expect(component.readOpen()).toBe(true);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('owns its open state', async () => {
    const onOpenChange = vi.fn();
    render(Dialog, {
      props: { title: 'Delete the file?', defaultOpen: true, onOpenChange },
    });
    await screen.findByRole('dialog');
    await pressEscape();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    await expectGone();
  });

  it('leaves no content under a headline alone', async () => {
    render(Dialog, { props: { title: 'Saved', defaultOpen: true } });
    const dialog = await screen.findByRole('dialog');
    expect(dialog.querySelector('.content')).toBeEmptyDOMElement();
  });

  it('closes a full-screen dialog with its named close button, dismissible or not', async () => {
    const { rerender } = await openPage({
      variant: 'full-screen',
      dismissible: false,
      icon: iDelete,
    });
    expect(
      screen.getByRole('button', { name: 'Close Delete the file?' }),
    ).toBeInTheDocument();
    await rerender({ closeLabel: 'Fermer' });
    await fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    await expectGone();
  });

  it('answers Escape with the topmost of two dialogs', async () => {
    await openPage({ nested: true });
    const more = screen.getByRole('button', { name: 'More' });
    more.focus();
    await fireEvent.click(more);
    expect(screen.getByRole('button', { name: 'Inside' })).toHaveFocus();

    await pressEscape();
    await waitFor(() =>
      expect(screen.queryByText('Second')).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole('dialog', { name: 'Delete the file?' }),
    ).toBeInTheDocument();
    expect(more).toHaveFocus();
  });

  it.each(['basic', 'full-screen'] as const)(
    'has no accessibility violations (%s)',
    async (variant) => {
      await openPage({ variant });
      const { violations } = await axe(screen.getByRole('dialog'));
      expect(violations).toEqual([]);
    },
  );
});

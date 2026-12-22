import React, { useState } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { vi } from 'vitest';
import { iDelete } from '@udixio/icons-rounded-400/delete';
import { Dialog } from '../lib/index.js';

expect.extend(toHaveNoViolations);

type Props = Partial<React.ComponentProps<typeof Dialog>>;

/** A page with a button that opens the dialog, and whose actions close it. */
const Page = ({ onOpenChange, ...props }: Props) => {
  const [open, setOpen] = useState(false);
  const change = (next: boolean) => {
    onOpenChange?.(next);
    setOpen(next);
  };
  return (
    <>
      <button onClick={() => setOpen(true)}>Delete</button>
      <Dialog
        title="Delete the file?"
        supportingText="It cannot be restored."
        actions={
          <>
            <button onClick={() => setOpen(false)}>Cancel</button>
            <button onClick={() => setOpen(false)}>Confirm</button>
          </>
        }
        {...props}
        open={open}
        onOpenChange={change}
      />
    </>
  );
};

const openPage = (props: Props = {}) => {
  render(<Page {...props} />);
  const trigger = screen.getByRole('button', { name: 'Delete' });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
};
const pressEscape = () => fireEvent.keyDown(document, { key: 'Escape' });
const expectGone = () =>
  waitFor(() =>
    expect(screen.queryByText('Delete the file?')).not.toBeInTheDocument(),
  );
const scrim = () => document.querySelector('.overlay') as HTMLElement;

describe('Dialog', () => {
  it('renders nothing while it is closed', () => {
    render(<Dialog title="Hidden">Body</Dialog>);
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
  });

  it('exposes a modal dialog, named by its title and described by its supporting text', () => {
    openPage();
    const dialog = screen.getByRole('dialog', { name: 'Delete the file?' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('It cannot be restored.');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Delete the file?' }),
    ).toBeInTheDocument();
  });

  it('keeps the description of the author next to its own', () => {
    render(
      <>
        <p id="more">Two people use it.</p>
        <Dialog
          defaultOpen
          title="Delete?"
          supportingText="It cannot be restored."
          aria-describedby="more"
        />
      </>,
    );
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      'It cannot be restored. Two people use it.',
    );
  });

  it('takes the page away while it is open, and gives it back with the focus', async () => {
    const trigger = openPage();
    const page = trigger.parentElement as HTMLElement;
    expect(page.inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(page.inert).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(trigger).toHaveFocus();
    await expectGone();
  });

  it('gives the focus back to its trigger when its content takes the focus as it mounts', () => {
    const trigger = openPage({
      children: <input aria-label="Reason" autoFocus />,
    });
    expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveFocus();
    pressEscape();
    expect(trigger).toHaveFocus();
  });

  it.each([
    ['Escape', pressEscape],
    ['a press on the scrim', () => fireEvent.click(scrim())],
  ])('closes on %s', async (_, dismiss) => {
    const onOpenChange = vi.fn();
    openPage({ onOpenChange });
    dismiss();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    await expectGone();
  });

  it('waits for one of its actions when it is not dismissible', async () => {
    const onOpenChange = vi.fn();
    openPage({ onOpenChange, dismissible: false, role: 'alertdialog' });
    pressEscape();
    fireEvent.click(scrim());
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await expectGone();
  });

  it('stays open for an owner that refuses to close it', () => {
    const onOpenChange = vi.fn();
    render(<Dialog open title="Kept" onOpenChange={onOpenChange} />);
    pressEscape();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(screen.getByRole('dialog', { name: 'Kept' })).toBeInTheDocument();
  });

  it('closes a full-screen dialog with its named close button, dismissible or not', async () => {
    const onOpenChange = vi.fn();
    openPage({
      variant: 'full-screen',
      dismissible: false,
      closeLabel: 'Fermer',
      onOpenChange,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    await expectGone();
  });

  it('names the close button after the title by default, and shows it only full-screen', () => {
    const { rerender } = render(
      <Dialog open title="New event" variant="full-screen" />,
    );
    expect(
      screen.getByRole('button', { name: 'Close New event' }),
    ).toBeInTheDocument();
    rerender(<Dialog open title="New event" icon={iDelete} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector('.dialog .icon')).toBeInTheDocument();
  });

  it('answers Escape with the topmost of two dialogs', async () => {
    const Stack = () => {
      const [second, setSecond] = useState(false);
      return (
        <Dialog defaultOpen title="First">
          <button onClick={() => setSecond(true)}>More</button>
          <Dialog title="Second" open={second} onOpenChange={setSecond}>
            <button>Inside</button>
          </Dialog>
        </Dialog>
      );
    };
    render(<Stack />);
    const more = screen.getByRole('button', { name: 'More' });
    more.focus();
    fireEvent.click(more);
    expect(screen.getByRole('button', { name: 'Inside' })).toHaveFocus();

    pressEscape();
    await waitFor(() =>
      expect(screen.queryByText('Second')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog', { name: 'First' })).toBeInTheDocument();
    expect(more).toHaveFocus();
  });

  it('gives the page back when it unmounts open', () => {
    const { unmount, container } = render(<Dialog defaultOpen title="Gone" />);
    expect(container.inert).toBe(true);
    unmount();
    expect(container.inert).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('renders into its container, and takes away only what is in it', () => {
    const Bounded = () => {
      const [container, setContainer] = useState<HTMLElement | null>(null);
      return (
        <>
          <button>Outside</button>
          <div ref={setContainer} data-testid="box">
            <button>Inside the box</button>
          </div>
          {container && (
            <Dialog defaultOpen title="Bounded" container={container} />
          )}
        </>
      );
    };
    render(<Bounded />);
    expect(screen.getByTestId('box')).toContainElement(
      screen.getByRole('dialog'),
    );
    expect(screen.getByText('Inside the box').inert).toBe(true);
    expect(screen.getByText('Outside').inert).toBeFalsy();
  });

  it('works in strict mode', async () => {
    render(
      <React.StrictMode>
        <Page />
      </React.StrictMode>,
    );
    const trigger = screen.getByRole('button', { name: 'Delete' });
    act(() => trigger.focus());
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    pressEscape();
    expect(trigger).toHaveFocus();
    await expectGone();
    expect(document.body.style.overflow).toBe('');
  });

  it.each(['basic', 'full-screen'] as const)(
    'has no accessibility violations (%s)',
    async (variant) => {
      openPage({ variant, children: <p>More about it.</p> });
      // The landmarks are the page's, not the dialog's.
      const results = await axe(document.body, {
        rules: { region: { enabled: false } },
      });
      expect(results).toHaveNoViolations();
    },
  );
});

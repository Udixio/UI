import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createSelectController, type SelectController } from './select.js';
import { finishMotions } from './testing/animated-style.js';

const get = (id: string) => document.getElementById(id) as HTMLElement;

/** The least an adapter does: it renders the popup while the select is open or closing, and applies each state to it. */
function mountSelect() {
  document.body.innerHTML = `
    <button id="before">Before</button>
    <div id="field" style="position: fixed; left: 40px; top: 60px; width: 240px; height: 56px">
      <button id="trigger" role="combobox" aria-expanded="false">Country</button>
      <select id="control" tabindex="-1" aria-label="Country"></select>
    </div>
    <button id="after" style="position: fixed; left: 300px; top: 60px">After</button>`;
  const field = get('field');
  const trigger = get('trigger');
  let open = false;
  let disconnect: (() => void) | undefined;
  const onOpenChange = vi.fn((next: boolean) => {
    open = next;
    if (next && !document.getElementById('popup')) {
      field.insertAdjacentHTML(
        'beforeend',
        // The options are in a column, as in a menu: in a row, they can be wider than the field.
        `<div id="popup" popover="manual"><div role="listbox" style="display: flex; flex-direction: column">
          <button role="option" aria-selected="false" id="be">Belgium</button>
          <button role="option" aria-selected="true" id="fr">France</button>
          <button role="option" aria-selected="false" id="gr" disabled>Greece</button>
          <button role="option" aria-selected="false" id="it">Italy</button>
        </div></div>`,
      );
      disconnect = controller.connectPopup(get('popup'), () => {
        disconnect?.();
        get('popup').remove();
      });
    }
    controller.setOpen(next);
  });
  const controller: SelectController = createSelectController({
    field,
    trigger,
    control: get('control'),
    isOpen: () => open,
    onOpenChange,
  });
  trigger.addEventListener('click', () => onOpenChange(!open));
  return {
    onOpenChange,
    destroy() {
      disconnect?.();
      controller.destroy();
    },
  };
}

describe('createSelectController in the browser', () => {
  let select: ReturnType<typeof mountSelect>;

  beforeEach(() => {
    select = mountSelect();
    get('trigger').focus();
  });
  afterEach(() => {
    select.destroy();
    document.body.innerHTML = '';
  });

  it.each([
    ['{ArrowDown}', 'fr'],
    ['{ArrowUp}', 'fr'],
    ['{Enter}', 'fr'],
    [' ', 'fr'],
    ['{Home}', 'be'],
    ['{End}', 'it'],
    ['i', 'it'],
  ])('opens on the option that %s asks for', async (key, option) => {
    await userEvent.keyboard(key);
    expect(document.activeElement).toBe(get(option));
    expect(select.onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('shows the list under the field, at least as wide, and names it on the button', async () => {
    await userEvent.keyboard('{ArrowDown}');
    const list = get('popup').querySelector('[role="listbox"]')!;
    await finishMotions(list);
    const field = get('field').getBoundingClientRect();
    const popup = get('popup').getBoundingClientRect();

    expect(popup.top).toBeGreaterThanOrEqual(field.bottom);
    expect(popup.width).toBeGreaterThanOrEqual(field.width);
    expect(popup.left).toBeCloseTo(field.left, 0);
    expect(get('trigger').getAttribute('aria-controls')).toBe(list.id);
  });

  it('closes on Escape, gives the focus back, and leaves once its exit has ended', async () => {
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    await userEvent.keyboard('{ArrowDown}');
    outside.mockClear();
    await userEvent.keyboard('{Escape}');
    document.removeEventListener('keydown', outside);

    expect(select.onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(get('trigger'));
    expect(get('trigger').hasAttribute('aria-controls')).toBe(false);
    // A dialog that holds the field does not see the key.
    expect(outside).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(get('popup')).toBeNull());
  });

  it('closes on Tab, and lets the focus go to the next field', async () => {
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Tab}');
    expect(select.onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(get('after'));
  });

  it('closes when an option is chosen', async () => {
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(get('it'));
    expect(select.onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(get('trigger'));
  });

  it('closes on a press elsewhere, which keeps the focus where the press put it', async () => {
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(get('after'));
    expect(select.onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(get('after'));
  });

  it('opens again before its exit has ended, on the same list', async () => {
    await userEvent.keyboard('{ArrowDown}');
    const popup = get('popup');
    // One command for both keys: a round trip between them can outlast the exit.
    await userEvent.keyboard('{Escape}{ArrowDown}');
    await finishMotions(popup.querySelector('[role="listbox"]')!);
    expect(get('popup')).toBe(popup);
    expect(document.activeElement).toBe(get('fr'));
  });
});

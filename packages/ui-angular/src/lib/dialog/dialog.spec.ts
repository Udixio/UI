import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { iDelete } from '@udixio/icons-rounded-400/delete';
import { axe, toHaveNoViolations } from 'jest-axe';
import { Dialog } from './dialog';
import { DialogActions } from './dialog-actions';

expect.extend(toHaveNoViolations);

/** A page with a button that opens the dialog, and whose actions close it. */
@Component({
  standalone: true,
  imports: [Dialog, DialogActions],
  template: `
    <button id="trigger" (click)="open.set(true)">Delete</button>
    <udx-dialog
      title="Delete the file?"
      supportingText="It cannot be restored."
      class="w-90"
      [variant]="variant()"
      [role]="role()"
      [icon]="icon()"
      [dismissible]="dismissible()"
      [closeLabel]="closeLabel()"
      [open]="open()"
      (openChange)="change($event)"
    >
      <p>More about it.</p>
      <ng-container udxDialogActions>
        <button id="cancel" (click)="open.set(false)">Cancel</button>
        <button id="confirm" (click)="open.set(false)">Confirm</button>
      </ng-container>
    </udx-dialog>
  `,
})
class Page {
  readonly open = signal(false);
  readonly variant = signal<'basic' | 'full-screen'>('basic');
  readonly role = signal<'dialog' | 'alertdialog'>('dialog');
  readonly icon = signal<typeof iDelete | undefined>(undefined);
  readonly dismissible = signal(true);
  readonly closeLabel = signal<string | undefined>(undefined);
  readonly refuses = signal(false);
  readonly changes: boolean[] = [];

  change(open: boolean) {
    this.changes.push(open);
    if (!this.refuses()) this.open.set(open);
  }
}

@Component({
  standalone: true,
  imports: [Dialog],
  template: `<udx-dialog title="Welcome" role="alertdialog" defaultOpen />`,
})
class Uncontrolled {}

@Component({
  standalone: true,
  imports: [Dialog],
  template: `
    <udx-dialog title="First" defaultOpen>
      <button id="more" (click)="second.set(true)">More</button>
    </udx-dialog>
    <udx-dialog title="Second" [(open)]="second">
      <button id="inside">Inside</button>
    </udx-dialog>
  `,
})
class Stack {
  readonly second = signal(false);
}

const dialog = () =>
  document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
const get = (id: string) => document.getElementById(id) as HTMLElement;
const scrim = () => document.querySelector('.overlay') as HTMLElement;
const pressEscape = () =>
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );

describe('Dialog (Angular, consuming @udixio/core)', () => {
  let fixture: ComponentFixture<Page>;
  let page: Page;

  /** Renders until the exit of a closing dialog has been written. */
  const settle = async (target: ComponentFixture<unknown> = fixture) => {
    target.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    target.detectChanges();
  };
  const openPage = async () => {
    await settle();
    get('trigger').focus();
    get('trigger').click();
    await settle();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(Page);
    page = fixture.componentInstance;
    document.body.append(fixture.nativeElement);
  });
  afterEach(() => {
    fixture.destroy();
    expect(document.querySelector('.viewport')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('renders nothing while it is closed', async () => {
    await settle();
    expect(dialog()).toBeNull();
    expect(document.body.textContent).not.toContain('More about it.');
  });

  it('moves a modal dialog to the body, named by its title and described by its supporting text', async () => {
    await openPage();
    const surface = dialog() as HTMLElement;
    expect(fixture.nativeElement.contains(surface)).toBe(false);
    expect(surface.getAttribute('aria-modal')).toBe('true');
    const text = (attribute: string) =>
      get(surface.getAttribute(attribute) as string).textContent?.trim();
    expect(text('aria-labelledby')).toBe('Delete the file?');
    expect(text('aria-describedby')).toBe('It cannot be restored.');
    expect(surface.querySelector('h2')).not.toBeNull();
    expect(surface.textContent).toContain('More about it.');
    expect(surface.classList).toContain('w-90');
  });

  it('takes the page away while it is open, and gives it back with the focus', async () => {
    await openPage();
    expect(fixture.nativeElement.inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement?.id).toBe('cancel');

    get('cancel').click();
    await settle();
    expect(fixture.nativeElement.inert).toBe(false);
    expect(document.activeElement?.id).toBe('trigger');
    expect(dialog()).toBeNull();
  });

  it.each([
    ['Escape', pressEscape],
    ['a press on the scrim', () => scrim().click()],
  ])('closes on %s', async (_, dismiss) => {
    await openPage();
    dismiss();
    await settle();
    expect(page.changes).toEqual([false]);
    expect(dialog()).toBeNull();
  });

  it('waits for one of its actions when it is not dismissible', async () => {
    page.dismissible.set(false);
    page.role.set('alertdialog');
    await openPage();
    pressEscape();
    scrim().click();
    await settle();
    expect(page.changes).toEqual([]);
    expect(dialog()?.getAttribute('role')).toBe('alertdialog');
    get('confirm').click();
    await settle();
    expect(dialog()).toBeNull();
  });

  it('stays open for an owner that refuses to close it', async () => {
    page.refuses.set(true);
    await openPage();
    pressEscape();
    await settle();
    expect(page.changes).toEqual([false]);
    expect(dialog()).not.toBeNull();
  });

  it('closes a full-screen dialog with its close button, dismissible or not', async () => {
    page.variant.set('full-screen');
    page.dismissible.set(false);
    await openPage();
    const button = () =>
      dialog()?.querySelector('.header button[aria-label]') as HTMLElement;
    expect(button().getAttribute('aria-label')).toBe('Close Delete the file?');
    page.closeLabel.set('Fermer');
    await settle();
    expect(button().getAttribute('aria-label')).toBe('Fermer');
    button().click();
    await settle();
    expect(page.changes).toEqual([false]);
    expect(dialog()).toBeNull();
  });

  it('shows its icon in the basic variant only', async () => {
    page.icon.set(iDelete);
    await openPage();
    expect(dialog()?.querySelector('.icon')).not.toBeNull();
    page.variant.set('full-screen');
    await settle();
    expect(dialog()?.querySelector('.header > udx-icon')).toBeNull();
  });

  it('owns its open state, and leaves no native role nor title on its host', async () => {
    const uncontrolled = TestBed.createComponent(Uncontrolled);
    await settle(uncontrolled);
    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1);
    expect(uncontrolled.nativeElement.querySelector('udx-dialog').title).toBe(
      '',
    );
    pressEscape();
    await settle(uncontrolled);
    expect(dialog()).toBeNull();
    uncontrolled.destroy();
  });

  it('answers Escape with the topmost of two dialogs', async () => {
    const stack = TestBed.createComponent(Stack);
    await settle(stack);
    get('more').focus();
    get('more').click();
    await settle(stack);
    expect(document.activeElement?.id).toBe('inside');

    pressEscape();
    await settle(stack);
    expect(stack.componentInstance.second()).toBe(false);
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(document.activeElement?.id).toBe('more');
    stack.destroy();
  });

  it.each(['basic', 'full-screen'] as const)(
    'has no accessibility violations (%s)',
    async (variant) => {
      page.variant.set(variant);
      await openPage();
      expect(await axe(dialog() as HTMLElement)).toHaveNoViolations();
    },
  );
});

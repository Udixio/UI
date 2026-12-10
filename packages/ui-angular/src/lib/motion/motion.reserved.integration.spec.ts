/**
 * Steps B and E (review 5, Q3). B: a Udixio component reserves the channels and the presence it holds on its element (`reserveMotion`,
 * in its shared controller): a motion that writes a reserved channel, or takes a reserved presence, is refused, and development names the
 * component. E: a host whose component shows its surface in a portal or the top layer is marked `data-motion-box="none"`: nothing binds,
 * and development points to the component's own motion prop.
 */
import '@udixio/motion/presets';
import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { attach, defineMotion, getBinding } from '@udixio/motion';
import { AnchorPositioner } from '../anchor-positioner/anchor-positioner';
import { ContextMenu } from '../context-menu/context-menu';
import { MenuItem } from '../menu/menu-item';
import { SideSheet } from '../side-sheet/side-sheet';
import { Snackbar } from '../snackbar/snackbar';
import { Motion } from './motion';

defineMotion('reserved-lift', { keyframes: [{ y: 0 }, { y: -4 }] });

@Component({
  standalone: true,
  imports: [Snackbar, Motion],
  template: `<udx-snackbar
    udxPresence="rise"
    udxHover="reserved-lift"
    message="Saved"
  />`,
})
class SnackbarHost {}

@Component({
  standalone: true,
  imports: [SideSheet, Motion],
  template: `<udx-side-sheet udxPresence="fade" title="Filters"
    >Body</udx-side-sheet
  >`,
})
class SideSheetHost {}

@Component({
  standalone: true,
  imports: [Snackbar, Motion],
  template: `<udx-snackbar udxHover="grow" message="Saved" />`,
})
class SnackbarGrowHost {}

@Component({
  standalone: true,
  imports: [ContextMenu, MenuItem],
  template: `
    <udx-context-menu accessibleLabel="Document actions">
      <button contextMenuTrigger type="button">Document</button>
      <udx-menu-item label="Rename" />
    </udx-context-menu>
  `,
})
class ContextMenuHost {}

@Component({
  standalone: true,
  imports: [AnchorPositioner, ContextMenu, MenuItem, SideSheet, Motion],
  template: `
    <button #anchor type="button">Anchor</button>
    <udx-side-sheet udxPresence="fade" variant="modal" title="Filters"
      >Body</udx-side-sheet
    >
    <udx-anchor-positioner udxPresence="fade" [anchor]="anchor"
      >Panel</udx-anchor-positioner
    >
    <udx-context-menu udxPress="press" accessibleLabel="Actions">
      <button contextMenuTrigger type="button">Doc</button>
      <udx-menu-item label="Rename" />
    </udx-context-menu>
  `,
})
class NoBoxHosts {}

/** The development messages of a console spy that contain `text`. */
const reported = (spy: jest.SpyInstance, text: string): string[] =>
  spy.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes(text));

describe('a Udixio component holds the channels it animates (step B)', () => {
  let error: jest.SpyInstance;
  beforeEach(() => {
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => error.mockRestore());

  it('udx-snackbar: a presence on it is refused whole, the host carries none, and development names Snackbar', () => {
    const fixture = TestBed.createComponent(SnackbarHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector(
      'udx-snackbar',
    ) as HTMLElement;
    const panel = host.querySelector('[role="status"]') as HTMLElement;
    expect(getBinding(host, 'presence')).toBeUndefined();
    // No motion plays on the panel and nothing is written on its opacity: its presence is the Snackbar's own, at rest.
    expect(getBinding(panel, 'presence')?.handle).toBeNull();
    expect(panel.style.opacity).toBe('');
    expect(
      reported(
        error,
        '"rise" ignored: Snackbar already holds the presence of this element',
      ),
    ).toHaveLength(1);
    fixture.destroy();
  });

  it('udx-snackbar: a hover that writes a channel it does not reserve plays on it', async () => {
    const fixture = TestBed.createComponent(SnackbarHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement.querySelector(
      'udx-snackbar',
    ) as HTMLElement;
    expect(getBinding(host, 'hover')).toBeDefined();
    expect(reported(error, '"reserved-lift" ignored')).toHaveLength(0);
    fixture.destroy();
  });

  it('udx-snackbar: a hover that grows it is refused, since the Snackbar reserves its opacity and its scale', async () => {
    const fixture = TestBed.createComponent(SnackbarGrowHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement.querySelector(
      'udx-snackbar',
    ) as HTMLElement;
    expect(reported(error, '"grow" ignored: Snackbar animates')).toHaveLength(
      1,
    );
    expect(getBinding(host, 'hover')).toBeUndefined();
    fixture.destroy();
  });

  it('udx-side-sheet (standard): a presence on it is refused whole, and development names SideSheet', () => {
    const fixture = TestBed.createComponent(SideSheetHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector(
      'udx-side-sheet',
    ) as HTMLElement;
    expect(host.getAttribute('data-motion-box')).toBe('child');
    expect(getBinding(host, 'presence')).toBeUndefined();
    expect(
      getBinding(host.firstElementChild as HTMLElement, 'presence'),
    ).toBeUndefined();
    expect(
      reported(
        error,
        '"fade" ignored: SideSheet already holds the presence of this element',
      ),
    ).toHaveLength(1);
    fixture.destroy();
  });

  it('Menu: the surface of an open udx-context-menu holds its presence, and a presence attached on it is refused', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector(
      'button',
    ) as HTMLElement;
    trigger.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 10,
        clientY: 10,
      }),
    );
    fixture.detectChanges();
    await fixture.whenStable();
    const menu = fixture.nativeElement.querySelector(
      '[role="menu"]',
    ) as HTMLElement;
    expect(menu).not.toBeNull();
    const attachment = attach(menu, { presence: 'fade', present: false });
    expect(getBinding(menu, 'presence')).toBeUndefined();
    expect(
      reported(
        error,
        '"fade" ignored: Menu already holds the presence of this element',
      ),
    ).toHaveLength(1);
    attachment.detach();
    fixture.destroy();
  });
});

describe('a Udixio host with no box to give (step E)', () => {
  it('a modal udx-side-sheet, udx-anchor-positioner and udx-context-menu are marked none, bind nothing, and say so', () => {
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      const fixture = TestBed.createComponent(NoBoxHosts);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const hosts = [
        'udx-side-sheet',
        'udx-anchor-positioner',
        'udx-context-menu',
      ].map((selector) => root.querySelector(selector) as HTMLElement);
      expect(hosts.map((host) => host.getAttribute('data-motion-box'))).toEqual(
        ['none', 'none', 'none'],
      );
      for (const host of hosts) {
        expect(getBinding(host, 'presence')).toBeUndefined();
        expect(getBinding(host, 'press')).toBeUndefined();
      }
      const messages = reported(
        error,
        'has no box to give (data-motion-box="none")',
      );
      expect(messages).toHaveLength(3);
      for (const message of messages) expect(message).toContain('motion prop');
      fixture.destroy();
    } finally {
      error.mockRestore();
    }
  });
});

@Component({
  standalone: true,
  imports: [ContextMenu, MenuItem, SideSheet, Motion],
  template: `
    <div data-testid="presence" udxPresence="fade">Panel</div>
    <div data-testid="press" udxPress="press">Panel</div>
    <udx-context-menu udxPresence="fade" accessibleLabel="Actions">
      <button contextMenuTrigger type="button">Doc</button>
      <udx-menu-item label="Rename" />
    </udx-context-menu>
    <udx-side-sheet
      data-testid="modal"
      udxPresence="fade"
      variant="modal"
      title="Filters"
      >Body</udx-side-sheet
    >
  `,
})
class ServerMarks {}

describe('the presence mark, as the server writes it', () => {
  // The mark is read from the mutations of the render, so that a mark written and then taken away in the same test still shows.
  function marksWritten(render: () => void, root: Node): Element[] {
    const observer = new MutationObserver(() => undefined);
    observer.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-motion-phase'],
    });
    render();
    const written = observer
      .takeRecords()
      .map((record) => record.target as Element);
    observer.disconnect();
    return written;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
  });

  it('marks a present host whose presence gives a box', () => {
    const fixture = TestBed.createComponent(ServerMarks);
    const root = fixture.nativeElement as HTMLElement;
    const written = marksWritten(() => fixture.detectChanges(), root);
    expect(written).toContain(root.querySelector('[data-testid="presence"]'));
    fixture.destroy();
  });

  it('writes no mark on a host with no presence, nor on a host with no box to give', () => {
    const fixture = TestBed.createComponent(ServerMarks);
    const root = fixture.nativeElement as HTMLElement;
    const written = marksWritten(() => fixture.detectChanges(), root);
    expect(written).not.toContain(root.querySelector('[data-testid="press"]'));
    expect(written).not.toContain(root.querySelector('udx-context-menu'));
    // Its box is a host binding (`data-motion-box`), applied after the directive's ngOnInit.
    expect(written).not.toContain(root.querySelector('[data-testid="modal"]'));
    fixture.destroy();
  });
});

// The box forms a host takes, as its markup writes them. The server marks a form at rest exactly when the engine binds its presence on a
// box, and refuses it when the box the engine walks to is marked none.
@Component({
  standalone: true,
  imports: [Motion],
  template: `
    <div data-form="plain" udxPresence="fade"><span>Plain</span></div>
    <div data-form="none" data-motion-box="none" udxPresence="fade">
      <span>None</span>
    </div>
    <div data-form="child-marked" data-motion-box="child" udxPresence="fade">
      <span data-motion-box>Marked</span>
    </div>
    <div
      data-form="child-marked-none"
      data-motion-box="child"
      udxPresence="fade"
    >
      <span data-motion-box="none">Marked none</span>
    </div>
    <div data-form="child-first" data-motion-box="child" udxPresence="fade">
      <span>First</span><span>Second</span>
    </div>
    <div
      data-form="child-empty"
      data-motion-box="child"
      udxPresence="fade"
    ></div>
    <div
      data-form="child-nested-none"
      data-motion-box="child"
      udxPresence="fade"
    >
      <span data-motion-box="child"
        ><b data-motion-box="none">Nested none</b></span
      >
    </div>
  `,
})
class BoxFormsHost {}

describe('the server mark of a box form agrees with the engine (step E)', () => {
  it('each form is marked at rest on the server exactly when the engine binds its presence on a box', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
    const fixture = TestBed.createComponent(BoxFormsHost);
    fixture.detectChanges();
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      const verdicts = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
          '[data-form]',
        ),
      ).map((host) => {
        // The server's mark is read before the engine attaches, which writes its own state to the element.
        const marked = host.getAttribute('data-motion-phase') === 'rest';
        const before = error.mock.calls.length;
        attach(host, { presence: 'fade' }).detach();
        const refused = error.mock.calls
          .slice(before)
          .some(([message]) => String(message).includes('has no box to give'));
        return { form: host.dataset['form'], marked, refused };
      });
      expect(verdicts).toEqual([
        { form: 'plain', marked: true, refused: false },
        { form: 'none', marked: false, refused: true },
        { form: 'child-marked', marked: true, refused: false },
        { form: 'child-marked-none', marked: false, refused: true },
        { form: 'child-first', marked: true, refused: false },
        { form: 'child-empty', marked: true, refused: false },
        { form: 'child-nested-none', marked: false, refused: true },
      ]);
    } finally {
      error.mockRestore();
      fixture.destroy();
    }
  });
});

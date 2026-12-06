/**
 * Steps B and E (review 5, Q3). B: a component that animates its own element holds that kind there (`reserveMotion`, in its
 * shared controller), so `udxMotion` of that kind on it is ignored, and development names the component. E: a host whose
 * component shows its surface in a portal or the top layer is marked `data-motion-box="none"`: nothing binds, and development
 * points to the component's own motion input.
 */
import '@udixio/motion/presets';
import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { defineMotion, getMotion, getMotions, motion } from '@udixio/motion';
import { fade, press } from '@udixio/motion/presets';
import { AnchorPositioner } from '../anchor-positioner/anchor-positioner';
import { ContextMenu } from '../context-menu/context-menu';
import { MenuItem } from '../menu/menu-item';
import { SideSheet } from '../side-sheet/side-sheet';
import { Snackbar } from '../snackbar/snackbar';
import { Motion } from './motion';

@Component({
  standalone: true,
  imports: [Snackbar, Motion],
  template: `<udx-snackbar udxMotion="fade press" message="Saved" />`,
})
class SnackbarHost {}

@Component({
  standalone: true,
  imports: [SideSheet, Motion],
  template: `<udx-side-sheet udxMotion="fade" title="Filters"
    >Body</udx-side-sheet
  >`,
})
class SideSheetHost {}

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
    <udx-side-sheet udxMotion="fade" variant="modal" title="Filters"
      >Body</udx-side-sheet
    >
    <udx-anchor-positioner udxMotion="fade" [anchor]="anchor"
      >Panel</udx-anchor-positioner
    >
    <udx-context-menu udxMotion="press" accessibleLabel="Actions">
      <button contextMenuTrigger type="button">Doc</button>
      <udx-menu-item label="Rename" />
    </udx-context-menu>
  `,
})
class NoBoxHosts {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div udxMotion="fade press">Panel</div>`,
})
class FadeHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div [udxMotion]="name">Panel</div>`,
})
class NamedHost {
  name = '';
}

@Component({
  standalone: true,
  imports: [ContextMenu, MenuItem, Motion],
  template: `
    <div data-testid="presence" udxMotion="fade press">Panel</div>
    <div data-testid="waiting" udxMotion="reserved-spec-server-later">
      Panel
    </div>
    <div data-testid="emphasis" udxMotion="press">Panel</div>
    <udx-context-menu udxMotion="fade" accessibleLabel="Actions">
      <button contextMenuTrigger type="button">Doc</button>
      <udx-menu-item label="Rename" />
    </udx-context-menu>
  `,
})
class ServerMarks {}

/** The development messages of a console spy that contain `text`. */
const reported = (spy: jest.SpyInstance, text: string): string[] =>
  spy.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes(text));

describe('a Udixio component holds the kinds it animates (step B)', () => {
  let error: jest.SpyInstance;
  beforeEach(() => {
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => error.mockRestore());

  it('udx-snackbar: a presence on it is ignored, the host carries no presence, development names Snackbar; an emphasis binds', () => {
    const fixture = TestBed.createComponent(SnackbarHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector(
      'udx-snackbar',
    ) as HTMLElement;
    const panel = host.firstElementChild as HTMLElement;
    expect(getMotion(panel, 'presence')?.owner).toBe('Snackbar');
    expect(getMotion(panel, 'emphasis')?.verb).toBe('emphasize');
    expect(host.hasAttribute('data-motion-presence')).toBe(false);
    expect(host.hasAttribute('inert')).toBe(false);
    expect(
      reported(
        error,
        '"fade" ignored: Snackbar already holds a presence on this element',
      ),
    ).toHaveLength(1);
    fixture.destroy();
  });

  it('udx-side-sheet (standard): a presence on its panel is ignored, and development names SideSheet', () => {
    const fixture = TestBed.createComponent(SideSheetHost);
    fixture.detectChanges();
    const host = fixture.nativeElement.querySelector(
      'udx-side-sheet',
    ) as HTMLElement;
    expect(host.getAttribute('data-motion-box')).toBe('child');
    const panel = host.querySelector('[aria-hidden]') as HTMLElement;
    expect(getMotion(panel, 'presence')?.owner).toBe('SideSheet');
    expect(getMotion(panel, 'layout')?.owner).toBe('SideSheet');
    expect(host.hasAttribute('data-motion-presence')).toBe(false);
    expect(
      reported(
        error,
        '"fade" ignored: SideSheet already holds a presence on this element',
      ),
    ).toHaveLength(1);
    fixture.destroy();
  });

  it('Menu: the surface of an open udx-context-menu holds its presence, and a presence bound on it is ignored', async () => {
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
    expect(getMotion(menu, 'presence')?.owner).toBe('Menu');
    const binding = motion(menu, 'fade', { present: false });
    expect(menu.hasAttribute('data-motion-presence')).toBe(false);
    expect(
      reported(
        error,
        '"fade" ignored: Menu already holds a presence on this element',
      ),
    ).toHaveLength(1);
    binding.destroy();
    fixture.destroy();
  });
});

describe('the presence mark the server writes, when no presence of the list takes it', () => {
  // On the server, a present element that lists a motion is marked present (ngOnInit), so that its presence binds settled in the
  // browser. Here the mark is written as the server would before the first render in the browser.
  let error: jest.SpyInstance;
  beforeEach(() => {
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => error.mockRestore());

  it('goes from a udx-snackbar whose presence the Snackbar holds', () => {
    const fixture = TestBed.createComponent(SnackbarHost);
    const host = fixture.nativeElement.querySelector(
      'udx-snackbar',
    ) as HTMLElement;
    host.setAttribute('data-motion-presence', 'present');
    fixture.detectChanges();
    expect(host.hasAttribute('data-motion-presence')).toBe(false);
    fixture.destroy();
  });

  it('goes from a host with no box to give, whatever its list holds', () => {
    const fixture = TestBed.createComponent(NoBoxHosts);
    const root = fixture.nativeElement as HTMLElement;
    const hosts = [
      'udx-side-sheet',
      'udx-anchor-positioner',
      'udx-context-menu',
    ].map((selector) => root.querySelector(selector) as HTMLElement);
    for (const host of hosts)
      host.setAttribute('data-motion-presence', 'present');
    fixture.detectChanges();
    for (const host of hosts)
      expect(host.hasAttribute('data-motion-presence')).toBe(false);
    fixture.destroy();
  });

  it('stays on an element whose presence binds, which takes it settled', () => {
    const fixture = TestBed.createComponent(FadeHost);
    const host = fixture.nativeElement.querySelector('div') as HTMLElement;
    host.setAttribute('data-motion-presence', 'present');
    fixture.detectChanges();
    expect(getMotion(host, 'presence')?.verb).toBeDefined();
    expect(host.getAttribute('data-motion-presence')).toBe('present');
    fixture.destroy();
  });

  it('waits while a name of the list waits for its definition, and stays once it defines a presence', () => {
    const name = 'reserved-spec-later-presence';
    const fixture = TestBed.createComponent(NamedHost);
    fixture.componentInstance.name = name;
    const host = fixture.nativeElement.querySelector('div') as HTMLElement;
    host.setAttribute('data-motion-presence', 'present');
    fixture.detectChanges();
    expect(host.getAttribute('data-motion-presence')).toBe('present');
    defineMotion(name, fade.spec);
    expect(getMotion(host, 'presence')?.verb).toBeDefined();
    expect(host.getAttribute('data-motion-presence')).toBe('present');
    fixture.destroy();
  });

  it('goes once the name it waited for defines no presence', () => {
    const name = 'reserved-spec-later-emphasis';
    const fixture = TestBed.createComponent(NamedHost);
    fixture.componentInstance.name = name;
    const host = fixture.nativeElement.querySelector('div') as HTMLElement;
    host.setAttribute('data-motion-presence', 'present');
    fixture.detectChanges();
    expect(host.getAttribute('data-motion-presence')).toBe('present');
    defineMotion(name, press.spec);
    expect(host.hasAttribute('data-motion-presence')).toBe(false);
    fixture.destroy();
  });

  it('stops waiting once the directive is released: a later definition leaves the mark alone', async () => {
    const name = 'reserved-spec-later-released';
    const fixture = TestBed.createComponent(NamedHost);
    fixture.componentInstance.name = name;
    const host = fixture.nativeElement.querySelector('div') as HTMLElement;
    host.setAttribute('data-motion-presence', 'present');
    fixture.detectChanges();
    fixture.destroy();
    // The directive releases its bindings a macrotask after its destroy (ngOnDestroy).
    await new Promise((resolve) => setTimeout(resolve));
    defineMotion(name, press.spec);
    expect(host.getAttribute('data-motion-presence')).toBe('present');
  });
});

describe('the presence mark, as the server writes it', () => {
  // The mark is read from the mutations of the render, so that a mark written and then taken away in the same test still shows.
  function marksWritten(render: () => void, root: Node): Element[] {
    const observer = new MutationObserver(() => undefined);
    observer.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-motion-presence'],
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

  it('marks a host whose list holds a presence, and one whose name is not defined yet', () => {
    const fixture = TestBed.createComponent(ServerMarks);
    const root = fixture.nativeElement as HTMLElement;
    const written = marksWritten(() => fixture.detectChanges(), root);
    expect(written).toContain(root.querySelector('[data-testid="presence"]'));
    expect(written).toContain(root.querySelector('[data-testid="waiting"]'));
    fixture.destroy();
  });

  it('writes no mark on a host whose list holds no presence, nor on a host with no box to give', () => {
    const fixture = TestBed.createComponent(ServerMarks);
    const root = fixture.nativeElement as HTMLElement;
    const written = marksWritten(() => fixture.detectChanges(), root);
    expect(written).not.toContain(
      root.querySelector('[data-testid="emphasis"]'),
    );
    expect(written).not.toContain(root.querySelector('udx-context-menu'));
    fixture.destroy();
  });

  it('still marks a udx-snackbar: the Snackbar reserves its presence in the browser, which removes the mark (see above)', () => {
    // The limit until a component declares the kinds it reserves where the server can read them.
    const fixture = TestBed.createComponent(SnackbarHost);
    const root = fixture.nativeElement as HTMLElement;
    const written = marksWritten(() => fixture.detectChanges(), root);
    expect(written).toContain(root.querySelector('udx-snackbar'));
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
        expect(getMotions(host)).toEqual([]);
        expect(host.hasAttribute('data-motion-presence')).toBe(false);
      }
      expect(
        getMotions(root.querySelector('udx-context-menu button')!),
      ).toEqual([]);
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

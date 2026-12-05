import '@udixio/motion/presets';
import { Component, ViewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { defineMotion, getMotion, getMotions } from '@udixio/motion';
import { press } from '@udixio/motion/presets';
import { Motion } from './motion';

// Nothing is mocked here: the preset runs through the real core binding.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="box" udxMotion="fade"></div>`,
})
class FadeHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div udxMotion="angular-misspelt"></div>`,
})
class MisspeltHost {}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div udxMotion="rise" [udxMotionState]="state"></div>`,
})
class RevealHost {
  state = 0;
  @ViewChild(Motion) motion!: Motion;
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<nav data-testid="menu" udxMotion="fade" [udxMotionPresent]="open"><a href="/docs">Docs</a></nav>`,
})
class MenuHost {
  open = true;
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="box" udxMotion="fade slide press shake"></div>`,
})
class ListedHost {
  @ViewChild(Motion) motion!: Motion;
}

@Component({
  standalone: true,
  imports: [Motion],
  template: `<div data-testid="box" udxMotion="angular-wait-press fade"></div>`,
})
class WaitingHost {
  @ViewChild(Motion) motion!: Motion;
}

defineMotion('angular-split-line', {
  verb: 'appear',
  split: 'words',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
const LINES = ['Every word arrives in turn', 'The light comes in slowly', 'Let it settle'];

// A line of text in a split element: a new line is a new state, which plays its words.
@Component({
  standalone: true,
  imports: [Motion],
  template: `<p data-testid="lyric" udxMotion="angular-split-line" [udxMotionState]="line">{{ lines[line] }}</p>`,
})
class LyricHost {
  readonly lines = LINES;
  line = 0;
}

const waitFor = async (condition: () => boolean, timeout = 3000) => {
  const started = Date.now();
  while (!condition()) {
    if (Date.now() - started > timeout) throw new Error('condition not met');
    await new Promise(resolve => setTimeout(resolve, 20));
  }
};

describe('Motion (Angular directive, real core)', () => {
  it('plays the imported preset and marks the element present once it settles', async () => {
    const fixture = TestBed.createComponent(FadeHost);
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector(
      '[data-testid="box"]',
    ) as HTMLElement;

    await waitFor(() => box.getAttribute('data-motion-presence') === 'present');

    expect(box.getAttribute('data-motion-presence')).toBe('present');
    fixture.destroy();
  });

  it('keeps a node driven by udxMotionPresent in the DOM: hidden once its exit has played, shown again with its entry', async () => {
    const fixture = TestBed.createComponent(MenuHost);
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('[data-testid="menu"]') as HTMLElement;
    await waitFor(() => menu.getAttribute('data-motion-presence') === 'present');

    fixture.componentInstance.open = false;
    fixture.detectChanges();
    await waitFor(() => menu.style.display === '');
    expect(menu.hidden).toBe(true);
    expect(menu.isConnected).toBe(true);
    expect(menu.querySelector('a')?.getAttribute('href')).toBe('/docs');

    fixture.componentInstance.open = true;
    fixture.detectChanges();
    expect(menu.hidden).toBe(false);
    await waitFor(() => menu.getAttribute('data-motion-presence') === 'present');
    expect(menu.hasAttribute('inert')).toBe(false);
    fixture.destroy();
  });

  it('play() replays a reveal bound by name, through its core binding', async () => {
    const fixture = TestBed.createComponent(RevealHost);
    fixture.detectChanges();
    await waitFor(() => fixture.componentInstance.motion.bindingOf('view') !== undefined);
    const reveal = fixture.componentInstance.motion.bindingOf('view');
    expect(reveal?.verb).toBe('reveal');
    const replay = jest.spyOn(reveal!, 'play');

    fixture.componentInstance.motion.play();

    expect(replay).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('replays a reveal bound by name when udxMotionState changes', async () => {
    const fixture = TestBed.createComponent(RevealHost);
    fixture.detectChanges();
    await waitFor(() => fixture.componentInstance.motion.bindingOf('view') !== undefined);
    const replay = jest.spyOn(fixture.componentInstance.motion.bindingOf('view')!, 'play');

    fixture.componentInstance.state = 1;
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(replay).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('a play() asked before its name is defined plays once the motion is defined', () => {
    const fixture = TestBed.createComponent(WaitingHost);
    fixture.detectChanges();
    const directive = fixture.componentInstance.motion;

    expect(directive.play()).toBeUndefined();
    expect(directive.bindingOf('emphasis')).toBeUndefined();
    defineMotion('angular-wait-press', press.spec);

    expect(directive.bindingOf('emphasis')?.handle).not.toBeNull();
    expect(directive.bindingOf()).toBe(directive.bindingOf('emphasis'));
    fixture.destroy();
  });

  it('reports a misspelt name in development', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const fixture = TestBed.createComponent(MisspeltHost);
      fixture.detectChanges();

      expect(error).toHaveBeenCalledWith(expect.stringContaining('Unknown motion "angular-misspelt"'));
      fixture.destroy();
    } finally {
      error.mockRestore();
    }
  });

  it('binds one motion of each kind from a list, the first listed, and reports the others in development', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const fixture = TestBed.createComponent(ListedHost);
      fixture.detectChanges();
      const box = fixture.nativeElement.querySelector('[data-testid="box"]') as HTMLElement;
      const directive = fixture.componentInstance.motion;

      expect(getMotions(box)).toHaveLength(2);
      expect(directive.bindingOf('presence')).toBe(getMotion(box, 'presence'));
      expect(directive.bindingOf('emphasis')).toBe(getMotion(box, 'emphasis'));
      // Without a kind, what play() without a kind plays: the first listed that is not a presence.
      expect(directive.bindingOf()).toBe(getMotion(box, 'emphasis'));
      expect(getMotion(box)).toBe(getMotion(box, 'emphasis'));
      expect(error).toHaveBeenCalledWith(expect.stringContaining('"slide" ignored on an element that already has a presence motion ("fade")'));
      fixture.destroy();
    } finally {
      error.mockRestore();
    }
  });

  it('cuts each new line Angular renders in a split element, and its accessible copy follows', async () => {
    const piecesOf = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('[data-udx-piece]'), piece => piece.textContent).join(' ');
    const fixture = TestBed.createComponent(LyricHost);
    fixture.detectChanges();
    const lyric = fixture.nativeElement.querySelector('[data-testid="lyric"]') as HTMLElement;
    fixture.componentInstance.line = 1;
    fixture.detectChanges();
    TestBed.flushEffects();
    await waitFor(() => piecesOf(lyric) === LINES[1]);
    for (const line of [2, 0]) {
      fixture.componentInstance.line = line;
      fixture.detectChanges();
      TestBed.flushEffects();
      await waitFor(() => piecesOf(lyric) === LINES[line]);
      expect(lyric.querySelector('[data-udx-split-source]')?.textContent?.trim()).toBe(LINES[line]);
      expect(lyric.querySelectorAll('[data-udx-split]')).toHaveLength(1);
    }
    fixture.destroy();
  });
});

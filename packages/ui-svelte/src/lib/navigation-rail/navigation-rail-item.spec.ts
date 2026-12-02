import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import NavigationRailItem from './NavigationRailItem.svelte';
import NavigationRailItemToggle from './navigation-rail-item-toggle.fixture.svelte';
import { iHome } from '@udixio/icons-rounded-400/home';

describe('NavigationRailItem', () => {
  it('renders its label and icon', () => {
    render(NavigationRailItem, {
      props: { label: 'Home', icon: iHome, iconSelected: iHome, form: 'navigation-form' },
    });
    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('form', 'navigation-form');
  });
});

describe('NavigationRailItem label motion in a rail', () => {
  // jsdom has no Web Animations API and no layout: the engine plays through `Element.prototype.animate`, which this records, and
  // it checks the easing on a `KeyframeEffect`. Both browser APIs are outside the repository, so they are the only things stubbed.
  // A hold of a resting state is a zero-length call; a fade has a duration and ends at full opacity.
  const played: {
    target: Element;
    duration: number;
    endOpacity: number | undefined;
  }[] = [];
  const fadedIn = (target: Element | null) =>
    played.some(
      (call) =>
        call.target === target && call.duration > 0 && call.endOpacity === 1,
    );

  class EasingKeyframeEffect {
    constructor(
      _target: Element,
      _frames: unknown,
      private readonly timing: { easing?: string },
    ) {}
    getTiming() {
      return { easing: this.timing.easing ?? 'linear' };
    }
  }

  beforeEach(() => {
    played.length = 0;
    Object.defineProperty(window, 'KeyframeEffect', {
      configurable: true,
      value: EasingKeyframeEffect,
    });
    Object.defineProperty(Element.prototype, 'animate', {
      configurable: true,
      value(
        this: Element,
        keyframes: unknown,
        options?: { duration?: number },
      ) {
        const frames = Array.isArray(keyframes)
          ? (keyframes as Array<{ opacity?: unknown }>)
          : [];
        const endOpacity = frames.length
          ? Number(frames[frames.length - 1]?.opacity)
          : undefined;
        played.push({
          target: this,
          duration: Number(options?.duration ?? 0),
          endOpacity,
        });
        return Object.assign(new EventTarget(), {
          finished: new Promise<void>(() => undefined),
          playbackRate: 1,
          currentTime: 0,
          startTime: 0,
          effect: null,
          playState: 'running',
          play: () => undefined,
          pause: () => undefined,
          reverse: () => undefined,
          finish: () => undefined,
          cancel: () => undefined,
          commitStyles: () => undefined,
          persist: () => undefined,
        });
      },
    });
  });

  afterEach(() => {
    cleanup();
    delete (Element.prototype as { animate?: unknown }).animate;
    delete (window as { KeyframeEffect?: unknown }).KeyframeEffect;
  });

  it('animates the labels when the rail changes its variant: the controllers are updated, not re-created', async () => {
    render(NavigationRailItemToggle);
    const item = screen.getByRole('button', { name: 'Home' });
    played.length = 0;

    await fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await tick();

    // Extended: the horizontal label is the shown one. A re-created controller would set it at once and play nothing.
    const horizontal = item.querySelector('span[aria-hidden="false"]');
    expect(horizontal).not.toBeNull();
    expect(fadedIn(horizontal)).toBe(true);

    played.length = 0;
    await fireEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    await tick();

    const vertical = item.querySelector('span[aria-hidden="false"]');
    expect(vertical).not.toBeNull();
    expect(fadedIn(vertical)).toBe(true);
  });
});

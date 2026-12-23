// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSnackbarAutoDismissController,
  createSnackbarTransitionController,
} from './snackbar.js';

describe('createSnackbarAutoDismissController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not dismiss before duration elapses', () => {
    const onDismiss = vi.fn();
    const controller = createSnackbarAutoDismissController({
      duration: 1000,
      onDismiss,
    });

    vi.advanceTimersByTime(999);
    expect(onDismiss).not.toHaveBeenCalled();
    controller.destroy();
  });

  it('dismisses exactly once after duration elapses', () => {
    const onDismiss = vi.fn();
    const controller = createSnackbarAutoDismissController({
      duration: 1000,
      onDismiss,
    });

    vi.advanceTimersByTime(1000);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith();
    controller.destroy();
  });

  it('waits while the pointer or the focus is on the panel, then for the whole duration', () => {
    document.body.innerHTML = '<div><button></button></div>';
    const panel = document.querySelector('div') as HTMLElement;
    const close = document.querySelector('button') as HTMLElement;
    const onDismiss = vi.fn();
    const controller = createSnackbarAutoDismissController({
      panel,
      duration: 1000,
      onDismiss,
    });

    vi.advanceTimersByTime(900);
    panel.dispatchEvent(new Event('pointerenter'));
    close.focus();
    vi.advanceTimersByTime(5000);
    panel.dispatchEvent(new Event('pointerleave'));
    vi.advanceTimersByTime(5000);
    expect(onDismiss).not.toHaveBeenCalled();

    close.blur();
    vi.advanceTimersByTime(999);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledOnce();
    controller.destroy();
  });

  it('cancels the pending dismissal when destroyed early', () => {
    const onDismiss = vi.fn();
    const controller = createSnackbarAutoDismissController({
      duration: 1000,
      onDismiss,
    });

    controller.destroy();
    vi.advanceTimersByTime(1000);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe('createSnackbarTransitionController', () => {
  const setUp = () => {
    document.body.innerHTML =
      '<button id="before"></button><div><button id="close"></button></div><button id="after"></button>';
    const get = (id: string) => document.getElementById(id) as HTMLElement;
    const controller = createSnackbarTransitionController({
      panel: document.querySelector('div') as HTMLElement,
      open: true,
      reducedMotion: () => true,
    });
    return { controller, get };
  };

  it('gives the focus back to the element it came from as it closes', () => {
    const { controller, get } = setUp();
    get('before').focus();
    get('close').focus();
    controller.setOpen(false);
    expect(document.activeElement).toBe(get('before'));
    controller.destroy();
  });

  it('leaves a focus that is elsewhere', () => {
    const { controller, get } = setUp();
    get('before').focus();
    get('close').focus();
    get('after').focus();
    controller.setOpen(false);
    expect(document.activeElement).toBe(get('after'));
    controller.destroy();
  });
});

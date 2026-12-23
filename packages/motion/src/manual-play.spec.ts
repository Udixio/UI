import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportUnplayed } from './manual-play.js';
import type { UnreadMotion } from './read-motion.js';

const unread: UnreadMotion = {
  key: 'no-keyframes',
  frames: null,
  reason: 'no-keyframes',
};

describe('reportUnplayed', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reports a motion that plays nothing in a development build, when the caller asks for the report', () => {
    vi.stubGlobal('__MOTION_CHECKS__', true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    reportUnplayed({} as Element, unread, true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('reports nothing when the development checks are off, even if the caller asks for the report', () => {
    vi.stubGlobal('__MOTION_CHECKS__', false);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    reportUnplayed({} as Element, unread, true);
    expect(warn).not.toHaveBeenCalled();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportIgnored } from './ignored-report.js';

describe('reportIgnored', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports a message once on the same element', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const target = {} as Element;
    reportIgnored(target, '"a" ignored: first reason.');
    reportIgnored(target, '"a" ignored: first reason.');
    expect(error.mock.calls).toEqual([
      ['[@udixio/motion] "a" ignored: first reason.'],
    ]);
  });

  it('reports a different message on the same element', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const target = {} as Element;
    reportIgnored(target, 'first reason.');
    reportIgnored(target, 'second reason.');
    expect(error.mock.calls).toEqual([
      ['[@udixio/motion] first reason.'],
      ['[@udixio/motion] second reason.'],
    ]);
  });

  it('reports the same message on another element', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    reportIgnored({} as Element, 'same reason.');
    reportIgnored({} as Element, 'same reason.');
    expect(error).toHaveBeenCalledTimes(2);
  });
});

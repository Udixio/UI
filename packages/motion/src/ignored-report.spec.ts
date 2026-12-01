import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportIgnored } from './ignored-report.js';

describe('reportIgnored', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports one reason once on the same element, whatever its messages', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const target = {} as Element;
    reportIgnored(target, 'second-name-of-kind', '"a" ignored: first name.');
    reportIgnored(target, 'second-name-of-kind', '"b" ignored: second name.');
    expect(error.mock.calls).toEqual([
      ['[@udixio/motion] "a" ignored: first name.'],
    ]);
  });

  it('reports two reasons on the same element', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const target = {} as Element;
    reportIgnored(target, 'second-name-of-kind', 'first reason.');
    reportIgnored(target, 'no-box', 'second reason.');
    expect(error.mock.calls).toEqual([
      ['[@udixio/motion] first reason.'],
      ['[@udixio/motion] second reason.'],
    ]);
  });

  it('reports the same reason on another element', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    reportIgnored({} as Element, 'reserved-kind', 'same reason.');
    reportIgnored({} as Element, 'reserved-kind', 'same reason.');
    expect(error).toHaveBeenCalledTimes(2);
  });
});

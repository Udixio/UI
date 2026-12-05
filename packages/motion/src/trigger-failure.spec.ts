import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportTriggerFailure } from './trigger-failure.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('reportTriggerFailure', () => {
  it('reports a trigger once per element, in development, with the error as its cause', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const element = {} as Element;
    const cause = new Error('the watch failed');
    reportTriggerFailure(element, 'lift', cause, true);
    reportTriggerFailure(element, 'lift', new Error('a later failure'), true);
    expect(error).toHaveBeenCalledTimes(1);
    const [report] = error.mock.calls[0] as [Error];
    expect(report.message).toContain('"lift"');
    expect(report.cause).toBe(cause);
  });

  it('reports each trigger of an element, and the same trigger of another element', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const first = {} as Element;
    const second = {} as Element;
    reportTriggerFailure(first, 'lift', new Error('one'), true);
    reportTriggerFailure(first, 'dip', new Error('two'), true);
    reportTriggerFailure(second, 'lift', new Error('three'), true);
    expect(error).toHaveBeenCalledTimes(3);
  });

  it('is silent in production', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    reportTriggerFailure(
      {} as Element,
      'lift',
      new Error('the watch failed'),
      false,
    );
    expect(error).not.toHaveBeenCalled();
  });
});

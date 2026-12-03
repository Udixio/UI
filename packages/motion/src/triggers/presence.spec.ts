import { describe, expect, it } from 'vitest';
import type { TriggerRuntime } from '../attach.js';
import { presenceTrigger } from './presence.js';

describe('presenceTrigger', () => {
  it('refuses a runtime without present(): the presence runtime is the one the engine binds it with', () => {
    const runtime = {
      name: 'presence',
      element: {} as Element,
    } as unknown as TriggerRuntime;
    expect(() => presenceTrigger(runtime)).toThrow(TypeError);
    expect(() => presenceTrigger(runtime)).toThrow(/presence runtime/);
  });
});

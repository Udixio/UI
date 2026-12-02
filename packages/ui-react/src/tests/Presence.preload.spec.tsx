import { engineModule } from '@udixio/motion';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Presence } from '../lib/index.js';

describe('Presence on mount', () => {
  it('asks for the motion engine, so that the first element it shows later plays its entry', async () => {
    expect(engineModule()).toBeUndefined();
    render(<Presence />);
    await vi.waitFor(() => expect(engineModule()).toBeDefined());
  });
});

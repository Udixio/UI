import '@udixio/motion/presets';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { attachmentsOf, defineMotion, getBinding } from '@udixio/motion';
import { Motion, Presence } from '../lib/index.js';

defineMotion('integration-rise', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

/** Children with a presence trigger: the element is attached by its own triggers, as the presence of a Motion is. */
function Shown({ ids }: { ids: readonly string[] }) {
  return (
    <ul>
      <Presence>
        {ids.map((id) => (
          <Motion key={id} as="li" presence="integration-rise" data-testid={id}>
            {id}
          </Motion>
        ))}
      </Presence>
    </ul>
  );
}

describe('Presence with the real motion core', () => {
  it('attaches the first element a render shows inside a Presence in that render, so that it plays its entry', () => {
    const { queryByTestId, rerender } = render(<Shown ids={['a']} />);
    rerender(<Shown ids={['a', 'b']} />);

    const shown = queryByTestId('b') as HTMLElement;
    expect(attachmentsOf(shown)).toHaveLength(1);
    expect(getBinding(shown, 'presence')).toBeDefined();
  });
});

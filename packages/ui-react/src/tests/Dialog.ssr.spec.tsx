// @vitest-environment node

import { renderToStaticMarkup } from 'react-dom/server';
import { Dialog } from '../lib/index.js';

describe('Dialog (server rendering)', () => {
  it('renders nothing on the server, even open', () => {
    expect(typeof document).toBe('undefined');
    expect(
      renderToStaticMarkup(
        <Dialog defaultOpen title="Welcome">
          Body
        </Dialog>,
      ),
    ).toBe('');
  });
});

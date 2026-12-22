// @vitest-environment node

import { renderToStaticMarkup } from 'react-dom/server';
import { Select } from '../lib/index.js';

describe('Select (server rendering)', () => {
  it('renders its value, which submits without a script', () => {
    expect(typeof document).toBe('undefined');
    const html = renderToStaticMarkup(
      <Select
        label="Country"
        name="country"
        defaultValue="fr"
        options={[
          { value: 'be', label: 'Belgium' },
          { value: 'fr', label: 'France' },
        ]}
      />,
    );
    expect(html).toContain('role="combobox"');
    expect(html).toMatch(/<select[^>]*name="country"/);
    expect(html).toMatch(/<option value="fr" selected="">France/);
    expect(html).not.toContain('role="listbox"');
  });
});

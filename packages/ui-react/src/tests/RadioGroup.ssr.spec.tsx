// @vitest-environment node

import { renderToStaticMarkup } from 'react-dom/server';
import { Radio, RadioGroup } from '../lib/index.js';

describe('RadioGroup (server rendering)', () => {
  it('renders the selected option checked, with the name of the group', () => {
    const html = renderToStaticMarkup(
      <RadioGroup name="delivery" defaultValue="pickup" aria-label="Delivery">
        <Radio id="home" value="home" />
        <Radio id="pickup" value="pickup" />
      </RadioGroup>,
    );
    const inputs = html.match(/<input[^>]*>/g) ?? [];
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).not.toContain('checked');
    expect(inputs[1]).toContain('checked=""');
    expect(inputs[1]).toContain('name="delivery"');
  });
});

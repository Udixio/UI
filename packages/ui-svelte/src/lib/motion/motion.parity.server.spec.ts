// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Fixture from './motion.parity.fixture.svelte';

/** The opening tag of the panel in a server render. */
const panelTagOf = (body: string): string =>
  body.match(/<ul\b[^>]*data-testid="panel"[^>]*>/)?.[0] ?? '';

// The server render has no attachments: what the page holds is the markup, so the panel's `hidden` is what a visitor sees before any script runs (A4).
describe('A4: present with hidden: hidden on the server, shown with its entry', () => {
  it('a panel absent from its first render is hidden in the server HTML, and its links are in it', () => {
    const { body } = render(Fixture, {
      props: { triggers: {}, panelOpen: false },
    });

    expect(panelTagOf(body)).toMatch(/\shidden(=|\s|>)/);
    expect(body).toContain('Link');
  });

  it('a panel present at its first render is shown in the server HTML', () => {
    const { body } = render(Fixture, {
      props: { triggers: {}, panelOpen: true },
    });

    expect(panelTagOf(body)).not.toMatch(/\shidden/);
  });
});

import { afterEach, expect, it } from 'vitest';
import { attach, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import { layoutEngine } from '../layout-loader.js';

// This file runs with the engine cold: nothing in it loads the layout engine, so its one test must see it unloaded at the end.

defineMotion('cold-presence-fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

const CSS = `
  .column { position: relative; width: 300px; }
  .box { height: 40px; margin-bottom: 8px; }
`;

let host: HTMLElement | undefined;
let style: HTMLStyleElement | undefined;
const attached: Attachment[] = [];

const byId = (id: string) => document.getElementById(id) as HTMLElement;

function page(markup: string): void {
  style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  host = document.createElement('div');
  host.innerHTML = markup;
  document.body.append(host);
}

afterEach(() => {
  for (const attachment of attached.splice(0)) attachment.detach();
  host?.remove();
  style?.remove();
});

it('[Review Focus 3] a release exit with no layout motion bound neither fails nor loads the engine', async () => {
  page(
    '<div class="column"><div class="box" id="a"></div><div class="box" id="b"></div></div>',
  );
  const attachment = attach(byId('a'), {
    presence: { enter: 'cold-presence-fade', flow: 'release' },
  });
  attached.push(attachment);
  expect(await attachment.setPresent(false)).toBe('finished');
  expect(await attachment.setPresent(true)).toBe('finished');
  expect(layoutEngine()).toBeUndefined();
});

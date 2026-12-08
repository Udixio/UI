import { afterEach, expect, it } from 'vitest';
import { attach, getBinding, type Attachment } from '../attach.js';
import { layoutEngine, loadLayoutEngine } from '../layout-loader.js';

// This file runs with the engine cold, and its one test loads the engine in its middle.

const CSS = `
  .row { display: flex; justify-content: flex-start; width: 300px; height: 40px; }
  .row.end { justify-content: flex-end; }
  .box { flex: none; width: 50px; height: 40px; }
`;

let host: HTMLElement | undefined;
let style: HTMLStyleElement | undefined;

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
  host?.remove();
  style?.remove();
});

it('[Review Focus 2] a layout motion destroyed before the engine loads never follows, once it is loaded', async () => {
  page('<div class="row" id="row"><div class="box" id="box"></div></div>');
  const row = byId('row');
  const box = byId('box');
  expect(layoutEngine()).toBeUndefined();
  const attachment: Attachment = attach(
    box,
    { layout: true },
    { development: true },
  );
  attachment.detach();
  await loadLayoutEngine();
  expect(layoutEngine()).toBeDefined();
  row.classList.add('end');
  await Promise.resolve();
  expect(box.getAnimations()).toHaveLength(0);
  expect(getBinding(box, 'layout')).toBeUndefined();
  expect(box.style.translate).toBe('');
});

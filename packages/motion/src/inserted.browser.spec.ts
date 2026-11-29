import { afterEach, describe, expect, it, vi } from 'vitest';
import { insertedByScript, watchInsertions } from './inserted.js';

const frames: HTMLIFrameElement[] = [];

/** The document of a frame of its own, which no other test has watched. */
function frameDocument(): Document {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  frames.push(frame);
  const doc = frame.contentDocument;
  if (doc === null) throw new Error('the frame has no document');
  return doc;
}

/** Lets the observer deliver the mutations made so far, as the page's own tasks do. */
const delivered = () => new Promise<void>((resolve) => setTimeout(resolve));

afterEach(() => {
  for (const frame of frames.splice(0)) frame.remove();
});

describe('insertedByScript', () => {
  it('a node the parser writes while the document loads is page content', async () => {
    const doc = frameDocument();
    doc.open();
    expect(doc.readyState).toBe('loading');
    watchInsertions(doc);
    doc.write('<p id="written">Written by the parser</p>');
    // The observer delivers the write while the document still loads, as it does for the parser's own tasks.
    await delivered();
    doc.close();
    expect(insertedByScript(doc.getElementById('written') as HTMLElement)).toBe(
      false,
    );
  });

  it('a node a script adds after loading is inserted by script', async () => {
    watchInsertions();
    const node = document.createElement('p');
    document.body.append(node);
    await delivered();
    expect(insertedByScript(node)).toBe(true);
    node.remove();
  });

  it('the mutations not yet delivered are read in the task that inserted the node', () => {
    watchInsertions();
    const node = document.createElement('p');
    document.body.append(node);
    expect(insertedByScript(node)).toBe(true);
    node.remove();
  });

  it('an element that is not connected is inserted by script', () => {
    watchInsertions();
    const list = document.createElement('ul');
    const item = document.createElement('li');
    list.append(item);
    expect(insertedByScript(item)).toBe(true);
  });

  it('a descendant of an added node is inserted by script', () => {
    watchInsertions();
    const list = document.createElement('ul');
    const item = document.createElement('li');
    list.append(item);
    document.body.append(list);
    expect(insertedByScript(item)).toBe(true);
    list.remove();
  });

  it('a node added before its document is watched is page content', () => {
    const doc = frameDocument();
    const node = doc.createElement('p');
    doc.body.append(node);
    watchInsertions(doc);
    expect(insertedByScript(node)).toBe(false);
  });

  it('an element of a document that is never watched is not inserted by script', () => {
    const doc = frameDocument();
    const node = doc.createElement('p');
    doc.body.append(node);
    expect(insertedByScript(node)).toBe(false);
  });

  it('watching a document twice adds one observer', () => {
    const doc = frameDocument();
    const observe = vi.spyOn(MutationObserver.prototype, 'observe');
    try {
      watchInsertions(doc);
      watchInsertions(doc);
      expect(
        observe.mock.calls.filter(([target]) => target === doc),
      ).toHaveLength(1);
    } finally {
      observe.mockRestore();
    }
  });
});

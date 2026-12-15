/** The nodes that a script inserted into a document that was no longer loading. The page's own content is every other node. */
const insertedNodes = new WeakSet<Node>();

/** What `watchInsertions` keeps for a document: its observer, and whether it records the mutations it delivers. */
interface Watch {
  readonly observer: MutationObserver;
  recording: boolean;
}

/** The watch of each document that `watchInsertions` has started. */
const watches = new WeakMap<Document, Watch>();

/**
 * Keeps the nodes that these mutations added, while the watch records. A mutation is judged by when it was made, not by the state of
 * the document when it is delivered: the parser's mutations are dropped even when they are delivered late.
 * @param watch - The watch of the document the mutations are in.
 * @param records - The mutations to process.
 */
function keep(watch: Watch, records: readonly MutationRecord[]): void {
  if (!watch.recording) return;
  for (const { addedNodes } of records)
    for (const node of addedNodes) insertedNodes.add(node);
}

/** Whether a root is a shadow root. The test is on its `host`, not on `instanceof`, which fails for a root of another realm. */
const isShadowRoot = (root: Node): boolean => 'host' in root;

/**
 * Starts, once per document, recording the nodes that scripts insert into it, so that `insertedByScript` can tell them from the
 * page's own content. It must run before the nodes it is to tell apart are added: a node added earlier counts as page content. The
 * nodes that the parser adds while the document loads are page content: recording starts when the document stops loading, after
 * the mutations still pending are dropped. Without a document, as on a server, it does nothing.
 * @param doc - The document to watch. Defaults to the page's document.
 */
export function watchInsertions(
  doc: Document | undefined = globalThis.document,
): void {
  if (doc === undefined || watches.has(doc)) return;
  const watch: Watch = {
    observer: new MutationObserver((records) => keep(watch, records)),
    recording: doc.readyState !== 'loading',
  };
  watch.observer.observe(doc, { childList: true, subtree: true });
  watches.set(doc, watch);
  if (watch.recording) return;
  const start = (): void => {
    if (doc.readyState === 'loading') return;
    doc.removeEventListener('readystatechange', start);
    // The parser's mutations still pending are page content: they are taken here, and dropped, before the recording starts.
    watch.observer.takeRecords();
    watch.recording = true;
  };
  doc.addEventListener('readystatechange', start);
}

/**
 * Whether a script inserted the element, or one of its ancestors, into a document that `watchInsertions` watches. An element that is
 * not connected has never been painted, so it counts as inserted: the observer cannot have seen it. So does an element in a shadow
 * tree, which the observer does not see, and which a script nearly always builds, whatever its host is. It is false for the page's
 * own content, and for a connected element of a document that was never watched. The mutations not yet delivered are read first,
 * so that the answer holds in the task that inserted the element.
 * @param element - The element to check.
 * @returns True when a script inserted it, or it is not connected, or it is in a shadow tree.
 */
export function insertedByScript(element: Element): boolean {
  if (!element.isConnected || isShadowRoot(element.getRootNode())) return true;
  const watch = watches.get(element.ownerDocument);
  if (watch === undefined) return false;
  keep(watch, watch.observer.takeRecords());
  for (let node: Node | null = element; node !== null; node = node.parentNode)
    if (insertedNodes.has(node)) return true;
  return false;
}

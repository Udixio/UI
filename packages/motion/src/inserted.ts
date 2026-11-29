/** The nodes that a script inserted into a document that was no longer loading. The page's own content is every other node. */
const insertedNodes = new WeakSet<Node>();

/** The observer of each document that `watchInsertions` has started. */
const observers = new WeakMap<Document, MutationObserver>();

/**
 * Keeps the nodes that these mutations added, unless the document is still loading: what its parser adds is page content.
 * @param doc - The document the mutations are in.
 * @param records - The mutations to process.
 */
function record(doc: Document, records: readonly MutationRecord[]): void {
  if (doc.readyState === 'loading') return;
  for (const { addedNodes } of records)
    for (const node of addedNodes) insertedNodes.add(node);
}

/**
 * Starts, once per document, recording the nodes that scripts insert into it, so that `insertedByScript` can tell them from the
 * page's own content. It must run before the nodes it is to tell apart are added: a node added earlier counts as page content.
 * Without a document, as on a server, it does nothing.
 * @param doc - The document to watch. Defaults to the page's document.
 */
export function watchInsertions(
  doc: Document | undefined = globalThis.document,
): void {
  if (doc === undefined || observers.has(doc)) return;
  const observer = new MutationObserver((records) => record(doc, records));
  observer.observe(doc, { childList: true, subtree: true });
  observers.set(doc, observer);
}

/**
 * Whether a script inserted the element, or one of its ancestors, into a document that `watchInsertions` watches. An element that is
 * not connected has never been painted, so it counts as inserted: the observer cannot have seen it. It is false for the page's own
 * content, and for a connected element of a document that was never watched. The mutations not yet delivered are read first, so
 * that the answer holds in the task that inserted the element.
 * @param element - The element to check.
 * @returns True when a script inserted it, or it is not connected.
 */
export function insertedByScript(element: Element): boolean {
  if (!element.isConnected) return true;
  const doc = element.ownerDocument;
  const observer = observers.get(doc);
  if (observer === undefined) return false;
  record(doc, observer.takeRecords());
  for (let node: Node | null = element; node !== null; node = node.parentNode)
    if (insertedNodes.has(node)) return true;
  return false;
}

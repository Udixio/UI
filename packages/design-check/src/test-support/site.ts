// A local site for the browser tests: its pages by path, a 404 for any other path, and the clicks its pages report. A
// request to /hit/<name> is a page telling that the button <name> was clicked: it is recorded, not served.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const HIT_PREFIX = '/hit/';

export interface Site {
  readonly origin: string;
  /** The names of the buttons the pages reported clicking, in order. */
  readonly hits: string[];
  close(): Promise<void>;
}

/** Serves the pages, by path, on a free port of 127.0.0.1. */
export async function startSite(
  pages: Readonly<Record<string, string>>,
): Promise<Site> {
  const hits: string[] = [];
  const server: Server = createServer((request, response) => {
    const path = (request.url ?? '/').split('?')[0];
    if (path.startsWith(HIT_PREFIX)) {
      hits.push(path.slice(HIT_PREFIX.length));
      response.writeHead(204).end();
      return;
    }
    if (!Object.hasOwn(pages, path)) {
      response
        .writeHead(404, { 'content-type': 'text/plain' })
        .end('not found');
      return;
    }
    response
      .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      .end(pages[path]);
  });
  await new Promise<void>((resolveListen) =>
    server.listen(0, '127.0.0.1', resolveListen),
  );
  const { port } = server.address() as AddressInfo;
  return {
    origin: 'http://127.0.0.1:' + port,
    hits,
    close: () =>
      new Promise<void>((resolveClose, reject) => {
        server.closeAllConnections();
        server.close((error) => (error ? reject(error) : resolveClose()));
      }),
  };
}

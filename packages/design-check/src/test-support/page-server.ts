import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** The pages a test server answers with: HTML by path, or a body with its own content type. */
export type TestPages = Readonly<
  Record<string, string | { readonly type: string; readonly body: string }>
>;

export interface TestServer {
  /** The origin the pages are served from. */
  readonly origin: string;
  close(): Promise<void>;
}

/**
 * A real HTTP server on a free port that answers the given paths and nothing else (404). The tests point the commands at
 * it with --url: it stands for the user's dev server.
 */
export async function startTestServer(pages: TestPages): Promise<TestServer> {
  const server: Server = createServer((request, response) => {
    const path = (request.url ?? '/').split('?')[0];
    const page = Object.hasOwn(pages, path) ? pages[path] : undefined;
    if (page === undefined) {
      response
        .writeHead(404, { 'content-type': 'text/plain' })
        .end('not found');
      return;
    }
    const { type, body } =
      typeof page === 'string'
        ? { type: 'text/html; charset=utf-8', body: page }
        : page;
    response.writeHead(200, { 'content-type': type }).end(body);
  });
  await new Promise<void>((resolveListen) =>
    server.listen(0, '127.0.0.1', resolveListen),
  );
  const { port } = server.address() as AddressInfo;
  return {
    origin: 'http://127.0.0.1:' + port,
    close: () =>
      new Promise<void>((resolveClose, reject) => {
        server.closeAllConnections();
        server.close((error) => (error ? reject(error) : resolveClose()));
      }),
  };
}

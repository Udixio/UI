import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const browserFolder = join(import.meta.dirname, '../browser');
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.js': 'text/javascript',
};
const app = new AngularNodeAppEngine();

/** The built file a URL names, if there is one. */
function builtFile(url: string): string | undefined {
  const { pathname } = new URL(url, 'http://localhost');
  const file = join(browserFolder, normalize(pathname));
  return existsSync(file) && statSync(file).isFile() ? file : undefined;
}

export const reqHandler = createNodeRequestHandler(async (req, res) => {
  const file = builtFile(req.url ?? '/');
  if (file) {
    res.setHeader(
      'Content-Type',
      TYPES[extname(file)] ?? 'application/octet-stream',
    );
    createReadStream(file).pipe(res);
    return;
  }
  const response = await app.handle(req);
  if (response) await writeResponseToNodeResponse(response, res);
  else res.writeHead(404).end();
});

if (isMainModule(import.meta.url)) {
  createServer((req, res) => {
    Promise.resolve(reqHandler(req, res)).catch((error: unknown) => {
      console.error(error);
      res.writeHead(500).end();
    });
  }).listen(Number(process.env['PORT'] ?? 4000));
}

// The build of `@udixio/ui-angular` is not in its package folder but in `dist/packages/ui-angular`, outside every
// `node_modules`: its own imports would not resolve from there. The app takes a copy of it, next to its dependencies.
import { cp, rm } from 'node:fs/promises';

const built = new URL('../../dist/packages/ui-angular/', import.meta.url);
const copy = new URL('./.ui-angular/', import.meta.url);

await rm(copy, { recursive: true, force: true });
await cp(built, copy, { recursive: true });

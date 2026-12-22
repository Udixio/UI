// The build of `@udixio/ui-angular` is in `dist/packages/ui-angular`, where its imports would resolve to the Angular of the repository.
// The app takes a copy of it in its `node_modules`, as an install from npm does, so that they resolve to its own Angular.
import { cp, rm } from 'node:fs/promises';

const built = new URL('../../dist/packages/ui-angular/', import.meta.url);
const copy = new URL('./node_modules/@udixio/ui-angular/', import.meta.url);

await rm(copy, { recursive: true, force: true });
await cp(built, copy, { recursive: true });

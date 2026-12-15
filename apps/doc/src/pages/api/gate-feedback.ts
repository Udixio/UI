// The development endpoint of the gate forms (GateFeedback.tsx): GET gives the entries of a page, POST saves one. The entries are written
// to .superpowers/gate-feedback/<page>.json at the root of the repository, which git ignores, for the orchestrator to read. It answers
// only under `astro dev`: a built site has no endpoint, and the form then keeps its entries in the browser.
import type { APIRoute } from 'astro';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  GATE_NAME,
  readGateSave,
  withGateEntry,
  type GateRecord,
} from '@/lib/gate-feedback';

export const prerender = false;

/** The folder of the entries: the root of the repository, from the doc app the dev server runs in. */
const FOLDER = resolve(process.cwd(), '../../.superpowers/gate-feedback');

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

async function readRecord(page: string): Promise<GateRecord> {
  try {
    return JSON.parse(
      await readFile(resolve(FOLDER, page + '.json'), 'utf8'),
    ) as GateRecord;
  } catch {
    return {};
  }
}

export const GET: APIRoute = async ({ url }) => {
  if (!import.meta.env.DEV) return new Response(null, { status: 404 });
  const page = url.searchParams.get('page') ?? '';
  if (!GATE_NAME.test(page)) return new Response(null, { status: 400 });
  return new Response(JSON.stringify(await readRecord(page)), {
    headers: JSON_HEADERS,
  });
};

export const POST: APIRoute = async ({ request }) => {
  if (!import.meta.env.DEV) return new Response(null, { status: 404 });
  const save = readGateSave(await request.json().catch(() => null));
  if (save === null) return new Response(null, { status: 400 });
  const record = withGateEntry(
    await readRecord(save.page),
    save.figure,
    save.entry,
  );
  await mkdir(FOLDER, { recursive: true });
  await writeFile(
    resolve(FOLDER, save.page + '.json'),
    JSON.stringify(record, null, 2) + '\n',
  );
  return new Response(JSON.stringify(record), { headers: JSON_HEADERS });
};

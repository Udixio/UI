// The maintainer's verdicts on a gate fixture: one entry per figure, a verdict and a remark. Shared by the form of a figure
// (GateFeedback.tsx), which keeps a copy in the browser, and by the development endpoint (pages/api/gate-feedback.ts), which writes
// them to a file of the repository that the orchestrator reads. Not a documentation example.

/** What the maintainer says of a figure: it looks right, or something is off. */
export const GATE_VERDICTS = ['ok', 'issue'] as const;
export type GateVerdict = (typeof GATE_VERDICTS)[number];

/** The verdict and the remark on one figure, and when they were saved (ISO 8601). */
export interface GateEntry {
  readonly verdict: GateVerdict | null;
  readonly remark: string;
  readonly at: string;
}

/** The entries of one fixture page, by figure. */
export type GateRecord = Readonly<Record<string, GateEntry>>;

/** The form of a page name and a figure name: kebab-case, as they are file names and keys. */
export const GATE_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The longest remark kept, in characters. */
export const GATE_REMARK_MAX = 4000;

/**
 * Reads the body of a save: a page, a figure and an entry, each checked. The time of the entry is the one given, or now.
 * @param body - The parsed JSON body.
 * @returns The save, or null when the body is not one.
 */
export function readGateSave(
  body: unknown,
): { page: string; figure: string; entry: GateEntry } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { page, figure, verdict, remark, at } = body as Record<string, unknown>;
  if (typeof page !== 'string' || !GATE_NAME.test(page)) return null;
  if (typeof figure !== 'string' || !GATE_NAME.test(figure)) return null;
  if (verdict !== null && !GATE_VERDICTS.includes(verdict as GateVerdict))
    return null;
  if (typeof remark !== 'string') return null;
  return {
    page,
    figure,
    entry: {
      verdict: verdict as GateVerdict | null,
      remark: remark.slice(0, GATE_REMARK_MAX),
      at:
        typeof at === 'string' && !Number.isNaN(Date.parse(at))
          ? at
          : new Date().toISOString(),
    },
  };
}

/**
 * The record of a page with the entry of one figure set, the others kept.
 * @param record - The record so far.
 * @param figure - The figure.
 * @param entry - Its entry.
 * @returns The new record.
 */
export function withGateEntry(
  record: GateRecord,
  figure: string,
  entry: GateEntry,
): GateRecord {
  return { ...record, [figure]: entry };
}

/**
 * The key under which the browser keeps the entry of a figure.
 * @param page - The fixture page.
 * @param figure - The figure.
 * @returns The key.
 */
export function gateStorageKey(page: string, figure: string): string {
  return `udx-gate-feedback:${page}:${figure}`;
}

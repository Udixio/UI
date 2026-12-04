// The form under a figure of a gate fixture: the maintainer says the figure looks right or that something is off, with a remark. Each
// save goes to the development endpoint (pages/api/gate-feedback.ts), which writes it where the orchestrator reads it, and to the
// browser, so that nothing is lost on a built site, where there is no endpoint. Not a documentation example.
import { useEffect, useId, useState } from 'react';
import { Button, TextField } from '@udixio/ui-react';
import {
  gateStorageKey,
  type GateEntry,
  type GateRecord,
  type GateVerdict,
} from '@/lib/gate-feedback';

const ENDPOINT = '/api/gate-feedback';

/** What the status line says after a save, or while nothing is saved. */
const STATUS = {
  idle: 'Not answered yet.',
  saving: 'Saving…',
  file: 'Saved for the orchestrator.',
  browser: 'Saved in this browser only: the dev server is not running.',
} as const;

export interface GateFeedbackProps {
  /** The fixture page, kebab-case. */
  page: string;
  /** The figure, kebab-case. */
  figure: string;
  /** What the form is about, read by assistive technologies. */
  label: string;
}

export function GateFeedback({ page, figure, label }: GateFeedbackProps) {
  const id = useId();
  const key = gateStorageKey(page, figure);
  const [verdict, setVerdict] = useState<GateVerdict | null>(null);
  const [remark, setRemark] = useState('');
  const [status, setStatus] = useState<keyof typeof STATUS>('idle');

  useEffect(() => {
    const kept = localStorage.getItem(key);
    if (kept !== null) {
      const entry = JSON.parse(kept) as GateEntry;
      setVerdict(entry.verdict);
      setRemark(entry.remark);
      setStatus('browser');
    }
    fetch(`${ENDPOINT}?page=${page}`)
      .then((response) =>
        response.ok ? (response.json() as Promise<GateRecord>) : null,
      )
      .then((record) => {
        const entry = record?.[figure];
        if (entry === undefined) return;
        setVerdict(entry.verdict);
        setRemark(entry.remark);
        setStatus('file');
      })
      .catch(() => undefined);
  }, [key, page, figure]);

  async function save(next: GateVerdict | null) {
    setVerdict(next);
    setStatus('saving');
    const entry: GateEntry = {
      verdict: next,
      remark,
      at: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(entry));
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ page, figure, ...entry }),
      });
      setStatus(response.ok ? 'file' : 'browser');
    } catch {
      setStatus('browser');
    }
  }

  return (
    <form
      aria-label={label}
      data-gate-feedback={figure}
      data-gate-verdict={verdict ?? ''}
      className="flex flex-col gap-3 rounded-2xl bg-surface-container p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save(verdict);
      }}
    >
      <div
        role="group"
        aria-labelledby={id + '-verdict'}
        className="flex flex-wrap items-center gap-2"
      >
        <span
          id={id + '-verdict'}
          className="text-label-large text-on-surface-variant"
        >
          Your verdict
        </span>
        <Button
          size="small"
          variant={verdict === 'ok' ? 'filled' : 'outlined'}
          aria-pressed={verdict === 'ok'}
          label="Looks right"
          onClick={() => void save('ok')}
        />
        <Button
          size="small"
          variant={verdict === 'issue' ? 'filled' : 'outlined'}
          aria-pressed={verdict === 'issue'}
          label="Something is off"
          onClick={() => void save('issue')}
        />
      </div>
      <TextField
        variant="outlined"
        multiline
        name={'remark-' + figure}
        label="Remark"
        placeholder="What you saw, in your own words"
        value={remark}
        onChange={setRemark}
        className="w-full"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="small"
          variant="tonal"
          type="submit"
          label="Save the remark"
        />
        <p role="status" className="text-body-small text-on-surface-variant">
          {STATUS[status]}
        </p>
      </div>
    </form>
  );
}

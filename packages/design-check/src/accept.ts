// The accepted findings of a project: a WARN that .udixio/design.json accepts is printed as an INFO "accepted" line with
// the reason the project gave, by every command that prints findings. A FAIL is never accepted: a lint rule is silenced
// at its source line instead (the Lint section of the README).
import {
  AGREED_PLACEHOLDER,
  DESIGN_CONFIG_PATH,
  REASON_PLACEHOLDER,
  USER_AGREED_KINDS,
  type AcceptEntry,
} from './design-config';
import type { Finding } from './finding';
import { placeEnd } from './finding-label';

/** The kind of an accepted finding: it prints as "INFO accepted <kind> <where>: <reason>". */
export const ACCEPTED_KIND = 'accepted';

/**
 * The accept entry of a kind, as the JSON text to add to the accept list of .udixio/design.json. Its reason is the
 * placeholder: the project writes its own, and the config reader refuses the placeholder as a reason. A kind only the
 * user accepts also carries the placeholder of its agreed words, which only the user gives.
 */
export function acceptEntryText(kind: string): string {
  const agreed = USER_AGREED_KINDS.includes(kind)
    ? ', "agreed": "' + AGREED_PLACEHOLDER + '"'
    : '';
  return (
    '{ "kind": ' +
    JSON.stringify(kind) +
    ', "reason": "' +
    REASON_PLACEHOLDER +
    '"' +
    agreed +
    ' }'
  );
}

/**
 * The line a command prints once after the WARN findings of a kind (see trailerLines in finding-docs.ts): the entry to
 * add to the accept list. A reason written anywhere else, in a plan or a report, does not accept the finding. A kind only
 * the user accepts is not the project's to accept: its line says so, and asks for what the user said.
 */
export function acceptHintLine(kind: string): string {
  const lead = USER_AGREED_KINDS.includes(kind)
    ? 'accept: only the user accepts this one: show them the page, then add '
    : 'accept: add ';
  return (
    lead +
    acceptEntryText(kind) +
    ' to the "accept" list of ' +
    DESIGN_CONFIG_PATH
  );
}

/**
 * The agreement an entry carries, in brackets after its reason: nothing for an entry without one. applyAccepted and the summary
 * of the gate print it the same way.
 */
export function agreedSuffix(entry: AcceptEntry): string {
  return entry.agreed === undefined ? '' : ' (agreed: ' + entry.agreed + ')';
}

/** The place of a finding: its message up to the colon that ends it (see placeEnd). */
export function placeOf({ message }: Pick<Finding, 'message'>): string {
  return message.slice(0, placeEnd(message));
}

/** Whether an entry accepts a finding: a WARN of its kind, in a place that holds its where when it has one. */
export function accepts(entry: AcceptEntry, finding: Finding): boolean {
  return (
    finding.level === 'WARN' &&
    finding.kind === entry.kind &&
    (entry.where === undefined || placeOf(finding).includes(entry.where))
  );
}

/**
 * What applyAccepted gives back for a finding: the finding itself, or, when an entry accepts it, the INFO accepted it
 * becomes, which keeps that entry as `accepting`. The summary of a gate reads the entry from there, not from the message.
 */
export type Applied<F extends Finding> = F & {
  readonly accepting?: AcceptEntry;
};

/**
 * The findings with each WARN that an entry accepts turned into an INFO accepted finding; the first entry that accepts
 * a finding gives its reason, and it is kept on the finding as `accepting`. Any other finding stays as it is, and an
 * accepted one keeps what it carries besides its level, kind and message (the width of a probe, say).
 */
export function applyAccepted<F extends Finding>(
  findings: readonly F[],
  accept: readonly AcceptEntry[],
): Applied<F>[] {
  return findings.map((finding): Applied<F> => {
    const entry = accept.find((candidate) => accepts(candidate, finding));
    if (entry === undefined) return finding;
    return {
      ...finding,
      level: 'INFO',
      kind: ACCEPTED_KIND,
      message:
        finding.kind +
        ' ' +
        placeOf(finding) +
        ': ' +
        entry.reason +
        agreedSuffix(entry),
      accepting: entry,
    };
  });
}

/** The entry that took an accepted finding (an INFO accepted, as applyAccepted makes it); undefined for any other finding. */
export function acceptingEntryOf(finding: Finding): AcceptEntry | undefined {
  return (finding as Applied<Finding>).accepting;
}

/** FAIL breaks the gate (exit 1); WARN and INFO are reported and do not. */
export type FindingLevel = 'FAIL' | 'WARN' | 'INFO';

/**
 * One thing a check found. kind is the check's stable id (the first word after the level on the printed line);
 * message is the rest of the line: "where: detail".
 */
export interface Finding {
  readonly level: FindingLevel;
  readonly kind: string;
  readonly message: string;
}

/** A finding for a place (where) and what is wrong there (detail). */
export function createFinding(
  level: FindingLevel,
  kind: string,
  where: string,
  detail: string,
): Finding {
  return { level, kind, message: `${where}: ${detail}` };
}

/** The line a finding prints as: "<LEVEL> <kind> <where>: <detail>". */
export function formatFinding({ level, kind, message }: Finding): string {
  return `${level} ${kind} ${message}`;
}

/** The first line of an error's message: a finding's detail names an error by its first line. */
export function firstLineOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split('\n')[0];
}

/** The kind of the INFO finding that says the planned verbs the probe sees (see seenPlannedMotion). */
export const PLANNED_SEEN_KIND = 'motion-planned-seen';

/** The kind of the INFO finding that notes what the motion judgement does not check (see judgeSection, probe-motion-plan.ts). */
export const PLAN_NOT_CHECKED_KIND = 'motion-plan-not-checked';

/** The kind of the INFO finding that notes a planned scrub the probe does not judge (see judgeSection, probe-motion-plan.ts). */
export const SCRUB_NOT_CHECKED_KIND = 'scrub-not-checked';

/** The kind of the WARN finding of a page whose views are all alike (see views-alike.ts). */
export const VIEWS_ALIKE_KIND = 'views-alike';

/** The kind of the WARN finding of a first screen whose largest view or picture takes too little of it (see first-screen-view.ts). */
export const FIRST_SCREEN_VIEW_KIND = 'first-screen-view-small';

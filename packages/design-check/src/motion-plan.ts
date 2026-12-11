// The motion plan of a project: the lines of its plan.md that say, for each section of the page, which verbs of
// @udixio/motion the section moves by. The format is fixed, and the design plugin teaches it:
//   Motion <n>: none
//   Motion <n>: <verb>[, <verb>...][, led]: <what the motion explains>
// <n> is the section's number as probe reports it (1-based, top-level sections). "led" is a flag, not a verb: the
// section's proof is carried by its motion, and the probe ignores it. parseMotionPlan reads a text and is pure;
// readMotionPlan reads the project's file. The comparison with the page is in probe-motion-plan.ts.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createFinding, type Finding } from './finding';
import { isMissingFile } from './missing-file';

/** The file of the plan, relative to the project directory. */
export const MOTION_PLAN_PATH = 'plan.md';

/** The verbs of @udixio/motion that a plan line can name. */
export const MOTION_VERBS = [
  'appear',
  'disappear',
  'emphasize',
  'reveal',
  'scrub',
  'loop',
  'layout',
] as const;

/** One of the verbs of MOTION_VERBS. */
export type MotionVerb = (typeof MOTION_VERBS)[number];

// The flag a line may give among its verbs.
const LED_FLAG = 'led';
const NONE = 'none';
// A line is a Motion line when it starts with "Motion" and a number, after an optional indent or list bullet.
const MOTION_LINE = /^\s*(?:[-*]\s+)?Motion\s+\d/;
// The shape of a Motion line: its section number, a colon, then the body.
const MOTION_SHAPE = /^\s*(?:[-*]\s+)?Motion\s+(\S+?)\s*:(.*)$/;

/** What a plan says about the motion of the page. */
export interface MotionPlan {
  /** Whether the plan has a Motion line at all: the comparison with the page is switched on by it. */
  readonly present: boolean;
  /** The verbs each section plans, by the section's number: none for a section that plans no motion. */
  readonly sections: ReadonlyMap<number, readonly MotionVerb[]>;
  /** One WARN motion-plan-unreadable for each line that cannot be read. */
  readonly findings: readonly Finding[];
}

// A line read: its section and verbs, or the reason it cannot be read.
type LineReading =
  | { readonly section: number; readonly verbs: readonly MotionVerb[] }
  | { readonly problem: string };

const isMotionVerb = (word: string): word is MotionVerb =>
  (MOTION_VERBS as readonly string[]).includes(word);

// One Motion line: its section, its verbs (none for "none"), or the reason it is not one that reads.
function readMotionLine(text: string): LineReading {
  const shape = MOTION_SHAPE.exec(text);
  if (shape === null)
    return {
      problem:
        'a Motion line needs one section number and a colon: "Motion <n>: ..."',
    };
  const [, number, rest] = shape;
  if (!/^\d+$/.test(number))
    return { problem: '"' + number + '" is not one section number' };
  const section = Number(number);
  if (section < 1) return { problem: 'section numbers start at 1' };
  const body = rest.trim();
  if (body === NONE) return { section, verbs: [] };
  const colon = body.indexOf(':');
  if (colon < 0)
    return {
      problem:
        'no explanation: write the verbs, a colon and what the motion explains, or "none"',
    };
  if (body.slice(colon + 1).trim() === '')
    return { problem: 'the explanation after the colon is empty' };
  const verbs: MotionVerb[] = [];
  let led = false;
  for (const word of body
    .slice(0, colon)
    .split(',')
    .map((item) => item.trim())) {
    if (word === '') return { problem: 'an empty word in the verb list' };
    if (word === LED_FLAG) {
      if (led) return { problem: '"led" is given twice' };
      led = true;
    } else if (isMotionVerb(word)) {
      if (verbs.includes(word))
        return { problem: '"' + word + '" is given twice' };
      verbs.push(word);
    } else
      return {
        problem:
          '"' +
          word +
          '" is not a verb of @udixio/motion (' +
          MOTION_VERBS.join(', ') +
          ') nor the flag ' +
          LED_FLAG,
      };
  }
  if (verbs.length === 0)
    return {
      problem:
        'no verb: name at least one verb before the colon, or write "none"',
    };
  return { section, verbs };
}

/**
 * The Motion lines of a plan text: each section's verbs, and a WARN for each line that starts a Motion line and cannot
 * be read (its line number is in the place). A section given twice keeps its first line.
 */
export function parseMotionPlan(text: string): MotionPlan {
  const sections = new Map<number, readonly MotionVerb[]>();
  const lineOf = new Map<number, number>();
  const findings: Finding[] = [];
  let present = false;
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    if (!MOTION_LINE.test(lines[index])) continue;
    present = true;
    const where = 'plan.md line ' + (index + 1);
    const reading = readMotionLine(lines[index]);
    if ('problem' in reading) {
      findings.push(
        createFinding('WARN', 'motion-plan-unreadable', where, reading.problem),
      );
      continue;
    }
    const first = lineOf.get(reading.section);
    if (first !== undefined) {
      findings.push(
        createFinding(
          'WARN',
          'motion-plan-unreadable',
          where,
          'section ' + reading.section + ' is already planned on line ' + first,
        ),
      );
      continue;
    }
    lineOf.set(reading.section, index + 1);
    sections.set(reading.section, reading.verbs);
  }
  return { present, sections, findings };
}

/** The motion plan of a project's plan.md; an empty one (not present, no finding) when the project has no such file. */
export async function readMotionPlan(projectDir: string): Promise<MotionPlan> {
  let text: string;
  try {
    text = await readFile(join(projectDir, MOTION_PLAN_PATH), 'utf8');
  } catch (error) {
    if (isMissingFile(error)) return parseMotionPlan('');
    throw error;
  }
  return parseMotionPlan(text);
}

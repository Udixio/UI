// The plan.md lines of the motion: parsed from text, and read from a project folder.
import { describe, expect, it } from 'vitest';
import {
  MOTION_PLAN_PATH,
  parseMotionPlan,
  readMotionPlan,
} from './motion-plan';
import { makeProject } from './test-support/project';

describe('parseMotionPlan', () => {
  it('reads the verbs of each section, none for a section that plans no motion, and skips the other lines', () => {
    const plan = parseMotionPlan(
      [
        '# Plan',
        'The hero is calm.',
        'Motion 1: loop, appear: the ribbon drifts slowly; the title and the actions arrive in turn.',
        'Motion 2: none',
        'Motion 3: reveal, led: each product view rises as it comes into view.',
      ].join('\n'),
    );
    expect(plan.present).toBe(true);
    expect(plan.findings).toEqual([]);
    expect([...plan.sections]).toEqual([
      [1, ['loop', 'appear']],
      [2, []],
      [3, ['reveal']],
    ]);
  });

  it('is not present without a line that starts with Motion and a section number', () => {
    const plan = parseMotionPlan(
      '# Plan\n\nMotion design is in the brief.\nMotion: none\n',
    );
    expect(plan).toMatchObject({ present: false, findings: [] });
    expect(plan.sections.size).toBe(0);
  });

  it('takes a markdown bullet, and the flag led wherever it stands in the verb list', () => {
    const plan = parseMotionPlan(
      '- Motion 1: led, scrub: the bar grows with the page.\n* Motion 2: loop, led: the dot pulses.\n',
    );
    expect(plan.findings).toEqual([]);
    expect([...plan.sections]).toEqual([
      [1, ['scrub']],
      [2, ['loop']],
    ]);
  });

  it('reports each line it cannot read as a WARN with its line number, and reads the others', () => {
    const plan = parseMotionPlan(
      [
        'Motion 1: bounce: the ball moves.',
        'Motion 2: loop',
        'Motion 3: loop:',
        'Motion 4: led: the ball moves.',
        'Motion 5: appear: a title.',
        'Motion 5: reveal: a card.',
        'Motion 0: none',
        'Motion 6, 7: none',
        'Motion 8 loop: the dot pulses.',
        'Motion 9: loop, loop: the dot pulses.',
      ].join('\n'),
    );
    expect(
      plan.findings.map((finding) => [
        finding.level,
        finding.kind,
        finding.message.split(': ')[0],
      ]),
    ).toEqual(
      [1, 2, 3, 4, 6, 7, 8, 9, 10].map((line) => [
        'WARN',
        'motion-plan-unreadable',
        'plan.md line ' + line,
      ]),
    );
    const reasons = plan.findings.map((finding) =>
      finding.message.slice(finding.message.indexOf(': ') + 2),
    );
    expect(reasons[0]).toMatch(/"bounce" is not a verb of @udixio\/motion/);
    expect(reasons[1]).toMatch(/no explanation/);
    expect(reasons[2]).toMatch(/the explanation after the colon is empty/);
    expect(reasons[3]).toMatch(/no verb/);
    expect(reasons[4]).toMatch(/section 5 is already planned on line 5/);
    expect(reasons[5]).toMatch(/section numbers start at 1/);
    expect(reasons[6]).toMatch(/one section number and a colon/);
    expect(reasons[7]).toMatch(/one section number and a colon/);
    expect(reasons[8]).toMatch(/"loop" is given twice/);
    // The first line of a number is the one read.
    expect(plan.sections.get(5)).toEqual(['appear']);
    expect(plan.present).toBe(true);
  });
});

describe('readMotionPlan', () => {
  it('reads the plan.md of the project', async () => {
    const project = await makeProject({
      [MOTION_PLAN_PATH]: '# Plan\nMotion 1: none\n',
    });
    try {
      const plan = await readMotionPlan(project.dir);
      expect(plan.present).toBe(true);
      expect([...plan.sections]).toEqual([[1, []]]);
    } finally {
      await project.remove();
    }
  });

  it('has no plan and no finding for a project without plan.md', async () => {
    const project = await makeProject({});
    try {
      expect(await readMotionPlan(project.dir)).toMatchObject({
        present: false,
        findings: [],
      });
    } finally {
      await project.remove();
    }
  });
});

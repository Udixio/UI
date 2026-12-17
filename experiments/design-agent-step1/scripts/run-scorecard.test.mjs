// The scorecard of a run, from a turns/ folder and review files written here as the lab and the reviewers write them:
// what the conversation cost, what the reviews gave, and the comparison with an earlier card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UsageError } from './lab-errors.mjs';
import { TURNS_DIR } from './lab.mjs';
import { parseReview, summariseReviews } from './review-grid.mjs';
import { efficiency, readRunTurns, sessionsCost } from './run-efficiency.mjs';
import { compareScorecards, main, OUTCOMES } from './run-scorecard.mjs';

async function folder(t) {
  const root = await mkdtemp(join(tmpdir(), 'run-scorecard-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

// One turn of a conversation, as `lab.mjs converse` leaves it.
async function writeTurn(lab, turn, { agent, user, reply, pictures = 0 }) {
  const prefix = join(lab, TURNS_DIR, String(turn).padStart(2, '0'));
  await mkdir(join(lab, TURNS_DIR), { recursive: true });
  await writeFile(prefix + '.json', JSON.stringify(agent));
  await writeFile(prefix + '.prompt.md', 'the prompt\n');
  if (user) await writeFile(prefix + '.sim.json', JSON.stringify(user));
  if (reply !== undefined) await writeFile(prefix + '.sim.md', reply + '\n');
  await writeFile(
    prefix + '.view.json',
    JSON.stringify({
      pictures: Array.from({ length: pictures }, (_, n) => ({
        path: 'p' + n,
      })),
    }),
  );
}

const agentTurn = (cost, minutes, steps) => ({
  session_id: 'agent',
  total_cost_usd: cost,
  duration_ms: minutes * 60000,
  num_turns: steps,
});
const userTurn = (session, cost) => ({
  session_id: session,
  total_cost_usd: cost,
  duration_ms: 30000,
  num_turns: 1,
});

// A conversation of four turns: the page is shown after turns 2, 3 and 4, sent back once, accepted once, then ended.
async function conversation(t) {
  const lab = await folder(t);
  await writeTurn(lab, 1, {
    agent: agentTurn(1, 2, 10),
    user: userTurn('u1', 0.1),
    reply: 'Nos clients sont des marchands.',
  });
  await writeTurn(lab, 2, {
    agent: agentTurn(5, 10, 80),
    user: userTurn('u2', 0.4),
    reply: 'Le haut de page est trop petit.',
    pictures: 4,
  });
  await writeTurn(lab, 3, {
    agent: agentTurn(8, 6, 40),
    user: userTurn('u3', 0.4),
    reply: 'Oui.',
    pictures: 4,
  });
  await writeTurn(lab, 4, {
    agent: agentTurn(8.5, 1, 2),
    user: userTurn('u4', 0.1),
    reply: 'DONE',
    pictures: 4,
  });
  return lab;
}

const review = (figures, body = 'The review.') =>
  body + '\n\n```json\n' + JSON.stringify(figures) + '\n```\n';
const figures = (grid, rest = {}) => ({
  verdict: 'generic for the trade',
  fit: 5,
  quality: 5,
  grid,
  ...rest,
});

test('a resumed session counts once, for its cost so far; separate sessions add up', () => {
  assert.equal(sessionsCost([agentTurn(1, 1, 1), agentTurn(5, 1, 1), null]), 5);
  assert.equal(sessionsCost([userTurn('a', 0.5), userTurn('b', 0.25)]), 0.75);
});

test('the efficiency of a conversation is read from its turns', async (t) => {
  const lab = await conversation(t);
  const effort = efficiency(await readRunTurns(lab));
  assert.equal(effort.turns, 4);
  assert.equal(effort.agentMinutes, 19);
  assert.equal(effort.agentSteps, 132);
  assert.equal(effort.agentCostUsd, 8.5);
  assert.equal(effort.userCostUsd, 1);
  assert.equal(effort.pageViews, 3);
  assert.equal(effort.pageReturns, 1);
});

test('a yes that carries a remark sends the page back', async (t) => {
  const lab = await folder(t);
  await writeTurn(lab, 1, {
    agent: agentTurn(1, 1, 1),
    user: userTurn('u1', 0.1),
    reply: 'Oui. La section 2 reste petite.',
    pictures: 4,
  });
  assert.equal(efficiency(await readRunTurns(lab)).pageReturns, 1);
});

test("the acceptance word is the brief's: another one is given", async (t) => {
  const lab = await folder(t);
  await writeTurn(lab, 1, {
    agent: agentTurn(1, 1, 1),
    user: userTurn('u1', 0.1),
    reply: 'Yes.',
    pictures: 4,
  });
  const turns = await readRunTurns(lab);
  assert.equal(efficiency(turns).pageReturns, 1);
  assert.equal(efficiency(turns, { accept: /^yes\.?$/i }).pageReturns, 0);
});

test('a folder with no turn is an error', async (t) => {
  const lab = await folder(t);
  await mkdir(join(lab, TURNS_DIR));
  await assert.rejects(readRunTurns(lab), /no turn/);
});

test('a review gives its figures in its last json block', () => {
  const text =
    'An example:\n\n```json\n{"verdict": "template"}\n```\n\n' +
    review(figures({ promise: 4, finish: 6 }));
  assert.deepEqual(parseReview(text), figures({ promise: 4, finish: 6 }));
});

test('a review without figures, or with a score that is not a number, is refused', () => {
  assert.throws(
    () => parseReview('No block.', 'a.md'),
    /a\.md has no json block/,
  );
  assert.throws(
    () => parseReview(review({ verdict: 'template', fit: 5, quality: 5 })),
    /no grid/,
  );
  assert.throws(
    () => parseReview(review(figures({ promise: '4' }))),
    /promise is not a number/,
  );
  assert.throws(
    () => parseReview(review(figures({ promise: 4 }, { fit: undefined }))),
    /no fit or quality/,
  );
});

test('the reviews of one page give their means and how far apart the reviewers stand', () => {
  const summary = summariseReviews([
    figures({ promise: 4, finish: 6 }, { fit: 4, quality: 4 }),
    figures({ promise: 6, finish: 6 }, { fit: 5, quality: 5 }),
  ]);
  assert.equal(summary.reviewers, 2);
  assert.equal(summary.fit, 4.5);
  assert.deepEqual(summary.grid, { promise: 5, finish: 6 });
  assert.equal(summary.gridMean, 5.5);
  assert.equal(summary.spread, 1);
  assert.equal(summary.criterionSpread, 2);
});

test('reviews that do not score the same criteria are refused', () => {
  assert.throws(
    () => summariseReviews([figures({ promise: 4 }), figures({ finish: 4 })]),
    /same criteria/,
  );
});

const card = (gridMean, spread, effort) => ({
  reviews: { gridMean, spread },
  efficiency: effort,
});
const effort = (agentMinutes, agentCostUsd, turns) => ({
  agentMinutes,
  agentCostUsd,
  turns,
});

test('a gain beyond the noise, for the same effort, is net progress', () => {
  const comparison = compareScorecards(
    card(5.6, 0.2, effort(80, 25, 18)),
    card(4.8, 0.3, effort(71, 24, 17)),
  );
  assert.equal(comparison.outcome, OUTCOMES.progress);
  assert.equal(comparison.noise, 0.3);
  assert.deepEqual(comparison.over, []);
});

test('the same gain for ten times the time is a gain at a cost', () => {
  const comparison = compareScorecards(
    card(5.6, 0.2, effort(710, 24, 17)),
    card(4.8, 0.3, effort(71, 24, 17)),
  );
  assert.equal(comparison.outcome, OUTCOMES.costly);
  assert.deepEqual(comparison.over, ['agentMinutes']);
  assert.equal(comparison.ratios.agentMinutes, 10);
});

test("a difference within the reviewers' noise is no measurable change, and a fall beyond it a regression", () => {
  const baseline = card(4.8, 0.3, effort(71, 24, 17));
  assert.equal(
    compareScorecards(card(5.0, 0, effort(71, 24, 17)), baseline).outcome,
    OUTCOMES.unchanged,
  );
  assert.equal(
    compareScorecards(card(4.2, 0, effort(71, 24, 17)), baseline).outcome,
    OUTCOMES.regression,
  );
  assert.equal(
    compareScorecards(card(5.2, 0, null), baseline, { noise: 0.5 }).outcome,
    OUTCOMES.unchanged,
  );
});

test('the command writes the card of a run and compares it with an earlier card', async (t) => {
  const lab = await conversation(t);
  const root = await folder(t);
  const reviewA = join(root, 'a.md');
  const reviewB = join(root, 'b.md');
  await writeFile(reviewA, review(figures({ promise: 6, finish: 6 })));
  await writeFile(reviewB, review(figures({ promise: 6, finish: 7 })));
  const baseline = join(root, 'baseline.json');
  await writeFile(baseline, JSON.stringify(card(4.8, 0.3, effort(19, 8.5, 4))));
  const out = join(root, 'card.json');
  const printed = [];
  const code = await main(
    [
      '--lab',
      lab,
      '--review',
      reviewA,
      '--review',
      reviewB,
      '--baseline',
      baseline,
      '--out',
      out,
    ],
    (line) => printed.push(line),
  );
  assert.equal(code, 0);
  const written = JSON.parse(await readFile(out, 'utf8'));
  assert.equal(written.reviews.gridMean, 6.25);
  assert.equal(written.efficiency.pageReturns, 1);
  assert.equal(written.comparison.outcome, OUTCOMES.progress);
  assert.match(printed.join('\n'), /against the baseline: net progress/);
  assert.match(printed.join('\n'), /sent back 1 times/);
});

test('the command needs a review, and numbers for its margin and noise', async () => {
  await assert.rejects(main([]), UsageError);
  await assert.rejects(
    main(['--review', 'a.md', '--margin', 'wide']),
    UsageError,
  );
});

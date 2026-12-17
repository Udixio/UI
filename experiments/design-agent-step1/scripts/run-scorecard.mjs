// The scorecard of a run: what its reviewers gave the page (review-grid.mjs) and what the conversation cost
// (run-efficiency.mjs), in one card, and the comparison of that card with an earlier one.
//
//   node scripts/run-scorecard.mjs --review <file> [--review <file>]... [--lab <dir>] [--out <card.json>]
//                                  [--baseline <card.json>] [--margin <ratio>] [--noise <points>] [--accept <regexp>]
//
// --lab is the folder of the run (the one that holds turns/); a page that no run of the lab produced has none.
// --baseline compares with an earlier card. A gain is a rise of the mean grid score beyond the reviewers' noise: the
// widest of the two cards' spreads between reviewers and of --noise. It is net progress only while the agent's time,
// its cost and the number of turns each stay within --margin of the baseline's; beyond, it is a gain at a cost.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { UsageError } from './lab-errors.mjs';
import { parseFlags } from './lab.mjs';
import { parseReview, summariseReviews } from './review-grid.mjs';
import { ACCEPT_REPLY, efficiency, readRunTurns } from './run-efficiency.mjs';

// How far above the baseline a run's time, cost or number of turns may be and still count as the same effort.
export const DEFAULT_MARGIN = 0.25;
export const OUTCOMES = {
  progress: 'net progress',
  costly: 'gain at a cost',
  unchanged: 'no measurable change',
  regression: 'regression',
};
// The measures of effort a comparison holds against the margin, with their names in the report.
export const EFFORT_MEASURES = [
  ['agentMinutes', 'agent time'],
  ['agentCostUsd', 'agent cost'],
  ['turns', 'turns'],
];

export async function buildScorecard({ lab, reviewFiles, accept }) {
  const reviews = await Promise.all(
    reviewFiles.map(async (file) =>
      parseReview(await readFile(file, 'utf8'), file),
    ),
  );
  return {
    reviews: summariseReviews(reviews),
    efficiency: lab ? efficiency(await readRunTurns(lab), { accept }) : null,
  };
}

// A card against an earlier one: { gain, noise, ratios, over, outcome }. ratios gives each measure of effort as a
// multiple of the baseline's, and over names those beyond the margin; both are empty when a card has no efficiency.
export function compareScorecards(
  card,
  baseline,
  { margin = DEFAULT_MARGIN, noise = 0 } = {},
) {
  const gain = card.reviews.gridMean - baseline.reviews.gridMean;
  const threshold = Math.max(
    noise,
    card.reviews.spread,
    baseline.reviews.spread,
  );
  const ratios = {};
  if (card.efficiency && baseline.efficiency)
    for (const [measure] of EFFORT_MEASURES)
      if (baseline.efficiency[measure] > 0)
        ratios[measure] =
          card.efficiency[measure] / baseline.efficiency[measure];
  const over = Object.keys(ratios).filter(
    (measure) => ratios[measure] > 1 + margin,
  );
  const outcome =
    gain > threshold
      ? over.length > 0
        ? OUTCOMES.costly
        : OUTCOMES.progress
      : gain < -threshold
        ? OUTCOMES.regression
        : OUTCOMES.unchanged;
  return { gain, noise: threshold, margin, ratios, over, outcome };
}

const fixed = (value, digits = 1) => value.toFixed(digits);

export function formatScorecard(card) {
  const { reviews, efficiency: effort } = card;
  const lines = [
    'verdicts: ' + reviews.verdicts.join(' / '),
    'fit ' + fixed(reviews.fit) + ', quality ' + fixed(reviews.quality),
    'grid mean ' +
      fixed(reviews.gridMean, 2) +
      ' (' +
      reviews.reviewers +
      ' reviewers, ' +
      fixed(reviews.spread, 2) +
      ' apart, at most ' +
      fixed(reviews.criterionSpread) +
      ' on one criterion)',
    ...Object.entries(reviews.grid).map(
      ([criterion, score]) => '  ' + criterion + ': ' + fixed(score),
    ),
  ];
  if (effort)
    lines.push(
      'turns ' + effort.turns + ', agent steps ' + effort.agentSteps,
      'agent time ' +
        fixed(effort.agentMinutes) +
        ' min, agent cost ' +
        fixed(effort.agentCostUsd, 2) +
        ' USD',
      'simulated user: ' +
        fixed(effort.userMinutes) +
        ' min, ' +
        fixed(effort.userCostUsd, 2) +
        ' USD',
      'page shown ' +
        effort.pageViews +
        ' times, sent back ' +
        effort.pageReturns +
        ' times',
    );
  return lines.join('\n');
}

export function formatComparison(comparison) {
  const sign = comparison.gain >= 0 ? '+' : '';
  const lines = [
    'against the baseline: ' + comparison.outcome,
    'grid mean ' +
      sign +
      fixed(comparison.gain, 2) +
      ' (noise ' +
      fixed(comparison.noise, 2) +
      ')',
  ];
  for (const [measure, label] of EFFORT_MEASURES)
    if (measure in comparison.ratios)
      lines.push(
        label +
          ' x' +
          fixed(comparison.ratios[measure], 2) +
          (comparison.over.includes(measure)
            ? ' (beyond the margin of ' + comparison.margin + ')'
            : ''),
      );
  return lines.join('\n');
}

function parseNumber(flag, value, fallback) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0)
    throw new UsageError('--' + flag + ' takes a number of at least 0');
  return number;
}

function parseAccept(value) {
  if (value === undefined) return ACCEPT_REPLY;
  try {
    return new RegExp(value, 'i');
  } catch (error) {
    throw new UsageError(
      '--accept takes a regular expression: ' + error.message,
    );
  }
}

const USAGE =
  'usage: node scripts/run-scorecard.mjs --review <file> [--review <file>]... [--lab <dir>] [--out <card.json>] [--baseline <card.json>] [--margin <ratio>] [--noise <points>] [--accept <regexp>]';

export async function main(argv, print = console.log) {
  const { positional, flags } = parseFlags(
    argv,
    ['review', 'lab', 'out', 'baseline', 'margin', 'noise', 'accept'],
    ['review'],
  );
  if (positional.length > 0 || !flags.review) throw new UsageError(USAGE);
  const options = {
    margin: parseNumber('margin', flags.margin, DEFAULT_MARGIN),
    noise: parseNumber('noise', flags.noise, 0),
  };
  const card = await buildScorecard({
    lab: flags.lab,
    reviewFiles: flags.review,
    accept: parseAccept(flags.accept),
  });
  print(formatScorecard(card));
  if (flags.baseline) {
    const baseline = JSON.parse(await readFile(flags.baseline, 'utf8'));
    card.comparison = {
      baseline: flags.baseline,
      ...compareScorecards(card, baseline, options),
    };
    print(formatComparison(card.comparison));
  }
  if (flags.out)
    await writeFile(flags.out, JSON.stringify(card, null, 2) + '\n');
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(
      error instanceof UsageError
        ? error.message
        : 'scorecard error: ' + error.message,
    );
    process.exitCode = error instanceof UsageError ? 2 : 3;
  }
}

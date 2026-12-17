// The figures of the reviews of one page. A review written after protocol/reference-review.md ends with a fenced json
// block: its verdict, its two scores and its grid, one score per criterion. parseReview reads that block;
// summariseReviews puts the reviews of one page together: the mean of each figure, and how far apart two reviewers of
// the same page stand, which is the noise a difference between two pages has to exceed.
const JSON_BLOCK = /```json\s*\n([\s\S]*?)\n```/g;

const isScore = (value) => typeof value === 'number' && Number.isFinite(value);
const mean = (values) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
const range = (values) => Math.max(...values) - Math.min(...values);

// The figures of one review: { verdict, fit, quality, grid }, from the last json block of its text.
export function parseReview(text, name = 'the review') {
  const blocks = [...String(text).matchAll(JSON_BLOCK)];
  if (blocks.length === 0) throw new Error(name + ' has no json block');
  let figures;
  try {
    figures = JSON.parse(blocks.at(-1)[1]);
  } catch (error) {
    throw new Error(name + ': its json block does not parse: ' + error.message);
  }
  const { verdict, fit, quality, grid } = figures ?? {};
  if (typeof verdict !== 'string' || verdict === '')
    throw new Error(name + ' gives no verdict');
  if (!isScore(fit) || !isScore(quality))
    throw new Error(name + ' gives no fit or quality score');
  if (grid === null || typeof grid !== 'object' || Array.isArray(grid))
    throw new Error(name + ' gives no grid');
  const criteria = Object.keys(grid);
  if (criteria.length === 0) throw new Error(name + ' gives an empty grid');
  for (const criterion of criteria)
    if (!isScore(grid[criterion]))
      throw new Error(
        name + ': the grid score of ' + criterion + ' is not a number',
      );
  return { verdict, fit, quality, grid };
}

// The reviews of one page together. gridMean is the mean, over the reviewers, of each reviewer's mean grid score;
// spread is the distance between the highest and the lowest of those reviewer means, and criterionSpread the widest
// distance between two reviewers on one criterion.
export function summariseReviews(reviews) {
  if (reviews.length === 0) throw new Error('no review to summarise');
  const criteria = Object.keys(reviews[0].grid);
  for (const review of reviews) {
    const own = Object.keys(review.grid);
    if (
      own.length !== criteria.length ||
      criteria.some((criterion) => !(criterion in review.grid))
    )
      throw new Error('the reviews do not score the same criteria');
  }
  const reviewerMeans = reviews.map((review) =>
    mean(Object.values(review.grid)),
  );
  const perCriterion = criteria.map((criterion) =>
    reviews.map((review) => review.grid[criterion]),
  );
  return {
    reviewers: reviews.length,
    verdicts: reviews.map((review) => review.verdict),
    fit: mean(reviews.map((review) => review.fit)),
    quality: mean(reviews.map((review) => review.quality)),
    grid: Object.fromEntries(
      criteria.map((criterion, index) => [
        criterion,
        mean(perCriterion[index]),
      ]),
    ),
    gridMean: mean(reviewerMeans),
    spread: range(reviewerMeans),
    criterionSpread: Math.max(...perCriterion.map(range)),
  };
}

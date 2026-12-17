# The scorecard of a run

A run is judged on two things together: what its reviewers gave the page, and what the conversation cost.

```
node scripts/run-scorecard.mjs --lab <the run's folder> --review <review a> --review <review b> \
  --baseline progression/40-grid-baseline/e0-15.card.json --noise 0.3 --out <card.json>
```

- The reviews are the ones `protocol/reference-review.md` asks for: each ends with its verdict, its two scores and
  its grid as a json block. The verdict and the two scores are what earlier runs were judged on; the grid mean is
  what two runs are compared on.
- The cost is read from the run's `turns/` folder: the number of turns, the agent's working time, steps and cost,
  the simulated user's cost, and how many times the user was shown the page and sent it back.
- Against a baseline, a rise of the grid mean counts only beyond the reviewers' noise: the widest of the two cards'
  spreads between reviewers and of `--noise`. It is **net progress** only while the agent's time, its cost and the
  number of turns each stay within `--margin` (0.25 by default) of the baseline's. Beyond, it is a **gain at a
  cost**, and it is reported as such, with the ratios.

## The baseline (2026-12-11)

Two fresh reviewers filled the grid on three pages. Two reviewers of the same page never stood further apart than
0.3 on the grid mean, nor than 1 point on one criterion: `--noise 0.3`.

| Page                              | Verdict               | Fit | Quality | Grid mean | Agent time | Agent cost | Turns | Sent back |
| --------------------------------- | --------------------- | --- | ------- | --------- | ---------- | ---------- | ----- | --------- |
| ceiling-1 (Pavexa's current site) | this company's        | 6.0 | 5.3     | 5.35      |            |            |       |           |
| E0-15                             | generic for the trade | 5.0 | 5.0     | 4.80      | 71 min     | 24.22 USD  | 17    | 5 of 8    |
| E0-16                             | generic for the trade | 4.5 | 4.5     | 4.25      | 132 min    | 30.63 USD  | 24    | 15 of 16  |

The cards and the six reviews are in `progression/40-grid-baseline/`. E0-15 is the baseline of the runs that follow.

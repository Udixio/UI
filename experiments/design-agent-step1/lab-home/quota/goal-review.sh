#!/bin/bash
# goal-review.sh <round>: two fresh Sonnet reviewers per site, in parallel.
R=$1; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
declare -A KIND=([software]="the home page of an online payments software company" [restaurant]="a restaurant (a seasonal bistro in Lyon)" [portfolio]="the portfolio of a freelance illustrator")
cd /home/joel/udixio-design-lab/reviews
for k in software restaurant portfolio; do for v in a b; do
M=/home/joel/udixio-design-lab/reviews/goal-$R-$k
echo "You are an independent reviewer. Read-only, except the one file you write. Read $X/protocol/content-review.md whole and follow it exactly. The site is ${KIND[$k]}. MATERIAL = $M/ (read conversation.md, content.md, plan.md and client-facts.md, nothing else). OUTFILE = $M/review-$v.md. Write in English. Answer with the json block only." | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write" --allowedTools "Read,Write" --permission-mode acceptEdits --add-dir $M --add-dir $X/protocol > $M/review-$v.log 2>&1 &
done; done
wait
python3 /home/joel/udixio-design-lab/.quota/goal-scores.py | tail -2

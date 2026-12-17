#!/bin/bash
# Usage: content-plan-review.sh <run-name>...  (runs in reviews/<run>/, writes content-plan-review.md)
X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
R=/home/joel/udixio-design-lab/reviews
cd $X
for n in "$@"; do
  M=$R/$n
  sed -e "s|MATERIAL|$M|" -e "s|OUTFILE|$M/content-plan-review.md|" protocol/content-plan-review-prompt.txt | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write,Glob" --allowedTools "Read,Write,Glob" --permission-mode acceptEdits --add-dir $M --add-dir $X > $M/content-plan-review.log 2>&1 &
done
wait
python3 /home/joel/udixio-design-lab/.quota/content-plan-scores.py "$@"

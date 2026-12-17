#!/bin/bash
LOG=/home/joel/udixio-design-lab/.quota/goal-1-restaurant-run.log
: > "$LOG"
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
echo "started $(date -Is)" >> "$LOG"
node scripts/lab.mjs converse goal-1-restaurant --prompt-file protocol/goal/restaurant-request.md --brief protocol/goal/restaurant-brief.md --max-turns 6 --model opus --effort high --max-minutes 25 --max-budget-usd 10 --setting-sources project,local --plugin-dir /home/joel/udixio-design-lab/plugins/807d3983/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 >> "$LOG" 2>&1
echo "ended $(date -Is) exit $?" >> "$LOG"

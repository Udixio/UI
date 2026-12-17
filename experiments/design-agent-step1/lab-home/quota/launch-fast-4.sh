#!/bin/bash
set -u
LOG=/home/joel/udixio-design-lab/.quota/fast-4-run.log
: > "$LOG"
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "preflight $(date -Is): docs $DOCS" >> "$LOG"
if [ "$DOCS" != "200" ]; then echo "ABORT: docs down" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
echo "started $(date -Is)" >> "$LOG"
node scripts/lab.mjs run fast-4 --prompt-file protocol/fast-1-request.md --model opus --effort high --max-minutes 40 --max-budget-usd 25 --setting-sources project,local --plugin-dir /home/joel/udixio-design-lab/plugins/94d46c7c/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 >> "$LOG" 2>&1
echo "ended $(date -Is) exit $?" >> "$LOG"

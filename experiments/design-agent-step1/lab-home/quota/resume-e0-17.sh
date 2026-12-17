#!/bin/bash
# E0-17, resumed by the operator after turn 21 failed on a network error.
LOG=/home/joel/udixio-design-lab/.quota/e0-17-run.log
echo "operator: turn 21 failed on a network error (the machine slept); resumed from turn 20" >> "$LOG"
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "preflight $(date -Is): docs $DOCS" >> "$LOG"
if [ "$DOCS" != "200" ]; then echo "ABORT: docs down" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
node /home/joel/udixio-design-lab/.quota/resume-converse.mjs /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1/scripts e0-17 0b02e777-8c5f-4fc4-97cf-25e9330e39e4 /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1/protocol/e0-17-brief.md 4 1440 /home/joel/udixio-design-lab/plugins/112d738b/plugins/udixio >> "$LOG" 2>&1
CODE=$?
echo "ended $(date -Is) exit $CODE" >> "$LOG"
exit $CODE

#!/bin/bash
# E0-16, resumed by the operator after the operator's own session ended and took the run with it (after turn 8).
LOG=/home/joel/udixio-design-lab/.quota/e0-16-run.log
echo "operator: the run was cut during turn 9 when the operator's session ended; resumed from turn 8" >> "$LOG"
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "preflight $(date -Is): docs $DOCS" >> "$LOG"
if [ "$DOCS" != "200" ]; then echo "ABORT: docs down" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
node /home/joel/udixio-design-lab/.quota/resume-converse.mjs /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1/scripts e0-16 dd256264-72ba-4779-962e-b75517f29a2a /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1/protocol/e0-16-brief.md 16 1440 /home/joel/udixio-design-lab/plugins/17ddec99/plugins/udixio >> "$LOG" 2>&1
CODE=$?
echo "ended $(date -Is) exit $CODE" >> "$LOG"
exit $CODE

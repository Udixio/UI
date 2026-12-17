#!/bin/bash
set -u
LOG=/home/joel/udixio-design-lab/.quota/fast-1-run.log
echo resume >> "$LOG"
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "preflight $(date -Is): docs $DOCS" >> "$LOG"
if [ "$DOCS" != "200" ]; then echo "ABORT: docs down" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
echo "started $(date -Is)" >> "$LOG"
node scripts/lab.mjs run fast-1 --resume df594644-bcf2-4e3d-bcc4-fe3f28863201 --message "Les trois agents de section ont terminé et répondu (leurs réponses sont dans cette session)." --model opus --effort high --setting-sources project,local --plugin-dir /home/joel/udixio-design-lab/plugins/50166c4c/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 >> "$LOG" 2>&1
echo "ended $(date -Is) exit $?" >> "$LOG"

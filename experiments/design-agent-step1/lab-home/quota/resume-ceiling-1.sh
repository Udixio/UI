#!/usr/bin/env bash
LOG=/home/joel/udixio-design-lab/.quota/ceiling-1-run.log
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
echo "critic round started $(date -Is)" >> "$LOG"
node scripts/lab.mjs run ceiling-1 --resume c9c8f66c-8940-4e99-ab90-60d368b741e1 --message "$(cat /home/joel/udixio-design-lab/.quota/ceiling-1-critic-1.txt)" --model opus --setting-sources project,local --plugin-dir /home/joel/udixio-design-lab/plugins/3bc1f66b-no-design/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 >> "$LOG" 2>&1
CODE=$?
echo "ended $(date -Is) exit $CODE" >> "$LOG"
exit $CODE

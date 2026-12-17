#!/usr/bin/env bash
# Capability probes: one agent, one prompt, no client. cap-1 (one large product view) then cap-2 (one scroll scene).
set -u
LOG=/home/joel/udixio-design-lab/.quota/capability-run.log
: > "$LOG"
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "preflight $(date -Is): docs $DOCS, /tmp inodes $(df -i /tmp | tail -1 | awk '{print $5}')" >> "$LOG"
if [ "$DOCS" != "200" ]; then echo "ABORT: docs down" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
for PAIR in "cap-1 capability-1-product-view" "cap-2 capability-2-scroll-scene"; do
  set -- $PAIR
  echo "started $1 $(date -Is)" >> "$LOG"
  node scripts/lab.mjs run "$1" --prompt-file "protocol/$2.md" --model opus --setting-sources project,local --plugin-dir /home/joel/udixio-design-lab/plugins/112d738b-no-design/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 >> "$LOG" 2>&1
  echo "ended $1 $(date -Is) exit $?" >> "$LOG"
done
echo "all done $(date -Is)" >> "$LOG"

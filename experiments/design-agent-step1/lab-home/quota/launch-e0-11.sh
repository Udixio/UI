#!/usr/bin/env bash
# E0-11 launcher: waits for the 5 h window to reset (22:30), repeats the preflight (usage, inodes, docs), then starts the run.
set -u
LOG=/home/joel/udixio-design-lab/.quota/e0-11-run.log
: > "$LOG"
TARGET=$(date -d "today 22:33" +%s)
echo "waiting until $(date -d @$TARGET -Is)" >> "$LOG"
while [ "$(date +%s)" -lt "$TARGET" ]; do sleep 20; done
cd /home/joel/udixio-design-lab/.quota
EVENT=$(echo ok | claude -p --model haiku --output-format stream-json --verbose --setting-sources project,local --tools "" 2>/dev/null | grep rate_limit_event | tail -1)
READ=$(printf '%s' "$EVENT" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const w=j.rate_limit_info?.unifiedWindows??j.rate_limit_info??j;console.log(Math.round((w.five_hour?.utilization??1)*100)+" "+Math.round((w.seven_day?.utilization??1)*100))}catch(e){console.log("100 100")}})')
FIVE=${READ% *}; SEVEN=${READ#* }
INODES=$(df -i /tmp | tail -1 | awk '{gsub("%","",$5); print $5}')
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "preflight $(date -Is): five_hour $FIVE %, seven_day $SEVEN %, /tmp inodes $INODES %, docs $DOCS" >> "$LOG"
if [ "$FIVE" -ge 65 ] || [ "$SEVEN" -ge 100 ] || [ "$INODES" -ge 50 ] || [ "$DOCS" != "200" ]; then echo "ABORT: preflight not met, run not started" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
echo "started $(date -Is)" >> "$LOG"
node scripts/lab.mjs converse e0-11 --prompt-file protocol/e0-7-prompt.md --brief protocol/e0-10-brief.md --max-turns 18 --share design/content --model opus --setting-sources project,local --plugin-dir /home/joel/udixio-design-lab/plugins/de48b951/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 >> "$LOG" 2>&1
CODE=$?
echo "ended $(date -Is) exit $CODE" >> "$LOG"
exit $CODE
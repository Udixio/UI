#!/bin/bash
# E0-14, resumed by the operator after a lab install fault (package.json did not declare the installed @udixio/motion).
LOG=/home/joel/udixio-design-lab/.quota/e0-14-run.log
cd /home/joel/udixio-design-lab/.quota
EVENT=$(echo ok | claude -p --model haiku --output-format stream-json --verbose --setting-sources project,local --tools "" 2>/dev/null | grep rate_limit_event | tail -1)
READ=$(printf '%s' "$EVENT" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const w=j.rate_limit_info?.unifiedWindows??j.rate_limit_info??j;console.log(Math.round((w.five_hour?.utilization??1)*100)+" "+Math.round((w.seven_day?.utilization??1)*100))}catch(e){console.log("100 100")}})')
FIVE=${READ% *}; SEVEN=${READ#* }
DOCS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4321/llms.txt)
echo "operator: the lab's package.json did not declare @udixio/motion (installed); declared, and the client's DONE after turn 10 replaced by the operator's line" >> "$LOG"
echo "preflight $(date -Is): five_hour $FIVE %, seven_day $SEVEN %, docs $DOCS" >> "$LOG"
if [ "$FIVE" -ge 40 ] || [ "$SEVEN" -ge 100 ] || [ "$DOCS" != "200" ]; then echo "ABORT: preflight not met, resume not started" >> "$LOG"; exit 3; fi
cd /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
node /home/joel/udixio-design-lab/.quota/resume-converse.mjs /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1/scripts e0-14 79437136-69be-433a-a9ea-d6b407754bf2 /home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1/protocol/e0-14-brief.md 16 1440 /home/joel/udixio-design-lab/plugins/3bc1f66b/plugins/udixio >> "$LOG" 2>&1
CODE=$?
echo "ended $(date -Is) exit $CODE" >> "$LOG"
exit $CODE

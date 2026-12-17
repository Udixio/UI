#!/bin/bash
R=$1; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
for k in software restaurant portfolio; do
M=/home/joel/udixio-design-lab/reviews/goal-$R-$k
echo "You count faults. Read-only, except the one file you write. Read $X/protocol/content-faults.md whole and follow it exactly. Folder = $M/ (read conversation.md, content.md and facts.md, nothing else). OUTFILE = $M/faults.md. Write in English. Answer with the json block only." | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write" --allowedTools "Read,Write" --permission-mode acceptEdits --add-dir $M --add-dir $X/protocol > $M/faults.log 2>&1 &
done
wait
python3 - $R <<'PY'
import json,re,sys
R=sys.argv[1]
for k in ['software','restaurant','portfolio']:
    t=open(f'/home/joel/udixio-design-lab/reviews/goal-{R}-{k}/faults.md').read()
    j=json.loads(re.findall(r'```json\s*\n(.*?)\n```',t,re.S)[-1]) if '```json' in t else json.loads(re.findall(r'\{[^{}]*"facts"[^{}]*\}',t)[-1])
    print(f"round {R} {k}: asked {j['asked']}/{j['facts']}, on page {j['on_page']}/{j['facts']}, invented {j['invented']}, doubts {j['doubts']}/6")
PY

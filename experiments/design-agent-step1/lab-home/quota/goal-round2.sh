#!/bin/bash
# goal-round.sh <round> : snapshots the plugin at HEAD of feat/design-page-goal, runs the three sites, gathers review material.
set -u
R=$1; L=/home/joel/udixio-design-lab; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
W=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-check-ref
SHA=${2:-$(git -C $W rev-parse --short=8 HEAD)}
mkdir -p $L/plugins/$SHA && git -C $W archive $SHA plugins/udixio | tar -x -C $L/plugins/$SHA
LOG=$L/.quota/goal-$R.log; echo "round $R plugin $SHA started $(date -Is)" > $LOG
cd $X
for k in software restaurant portfolio; do
  n=goal-$R-$k
  node scripts/lab.mjs new $n --from $L/bases/blank-motion-dev --with-package $L/packs/2026-12-15-50166c4c/udixio-design-check-0.0.0.tgz >/dev/null
  node scripts/lab.mjs converse $n --prompt-file protocol/goal/$k-request.md --brief protocol/goal/$k-brief-2.md --max-turns 8 --model opus --effort high --max-minutes 25 --max-budget-usd 10 --setting-sources project,local --plugin-dir $L/plugins/$SHA/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 > $L/.quota/$n-run.log 2>&1 &
done
wait
for k in software restaurant portfolio; do
  n=goal-$R-$k; M=$L/reviews/$n; mkdir -p $M
  python3 - "$L/$n" "$M" "protocol/goal/$k-request.md" >> $LOG <<'PY'
import json,sys,glob,os
d,m,req=sys.argv[1:]
out=["# Conversation\n","## Client (request)\n",open(req).read()]
cost=0;dur=0
for f in sorted(glob.glob(d+'/turns/[0-9][0-9].json')):
    j=json.load(open(f)); cost=max(cost,j.get('total_cost_usd',0)); dur+=j.get('duration_ms',0)
    out+=["\n## Agent\n",j.get('result','')]
    s=f.replace('.json','.sim.md')
    if os.path.exists(s): out+=["\n## Client\n",open(s).read()]
open(m+'/conversation.md','w').write('\n'.join(out))
print(os.path.basename(d), 'cost %.2f USD, agent time %.1f min, turns %d'%(cost,dur/60000,len(glob.glob(d+'/turns/[0-9][0-9].json'))))
PY
  cp $L/$n/project/design/content/*.md $M/content.md 2>/dev/null || echo "$n: no content file" >> $LOG
  [ -f $L/$n/project/plan.md ] && cp $L/$n/project/plan.md $M/
  cp protocol/goal/$k-facts-2.md $M/facts.md; sed '/^## Comment vous/,$d' protocol/goal/$k-brief-2.md > $M/client-facts.md
  tail -n1 $L/.quota/$n-run.log >> $LOG
done
echo "ended $(date -Is)" >> $LOG

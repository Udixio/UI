#!/bin/bash
# goal-pavexa.sh <round> [sha]: three runs of the same skill on the rich Pavexa client, then a fault count and a Stripe plan review for each.
set -u
R=$1; L=/home/joel/udixio-design-lab; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
W=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-check-ref
SHA=${2:-$(git -C $W rev-parse --short=8 HEAD)}
mkdir -p $L/plugins/$SHA && git -C $W archive $SHA plugins/udixio | tar -x -C $L/plugins/$SHA
LOG=$L/.quota/stripe-$R.log; echo "round $R plugin $SHA started $(date -Is)" > $LOG
cd $X
for i in 1 2 3; do
  n=stripe-$R-$i
  node scripts/lab.mjs new $n --from $L/bases/blank-motion-dev --with-package $L/packs/2026-12-15-50166c4c/udixio-design-check-0.0.0.tgz >/dev/null
  node scripts/lab.mjs converse $n --prompt-file protocol/goal/software-request.md --brief protocol/goal/pavexa-stripe-brief.md --max-turns 12 --model opus --effort high --max-minutes 25 --max-budget-usd 10 --setting-sources project,local --plugin-dir $L/plugins/$SHA/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 > $L/.quota/$n-run.log 2>&1 &
done
wait
for i in 1 2 3; do
  n=stripe-$R-$i; M=$L/reviews/$n; mkdir -p $M
  python3 - "$L/$n" "$M" >> $LOG <<'PY'
import json,sys,glob,os
d,m=sys.argv[1:]
out=["# Conversation\n"]
cost=0;dur=0
for f in sorted(glob.glob(d+'/turns/[0-9][0-9].json')):
    j=json.load(open(f)); cost=max(cost,j.get('total_cost_usd',0)); dur+=j.get('duration_ms',0)
    out+=["\n## Agent\n",j.get('result','')]
    s=f.replace('.json','.sim.md')
    if os.path.exists(s): out+=["\n## Client\n",open(s).read()]
open(m+'/conversation.md','w').write('\n'.join(out))
print(os.path.basename(d), 'cost %.2f USD, agent time %.1f min'%(cost,dur/60000))
PY
  cp $L/$n/project/design/content/*.md $M/content.md 2>/dev/null; [ -f $L/$n/project/plan.md ] && cp $L/$n/project/plan.md $M/
    echo "You count faults. Read-only, except the one file you write. Read $X/protocol/content-faults-stripe.md whole and follow it exactly. Folder = $M/ (read conversation.md and content.md, nothing else); Stripe's real home page is captured in $X/references/stripe/shots/home/ (page-1440.png, outline-1440.json, block-00..06-1440.png). OUTFILE = $M/faults.md. Write in English. Answer with the json block only." | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write" --allowedTools "Read,Write" --permission-mode acceptEdits --add-dir $M --add-dir $X/protocol > $M/faults.log 2>&1 &
  P=$M/plan; mkdir -p $P; cp $M/content.md $P/content-accueil.md; [ -f $M/plan.md ] && cp $M/plan.md $P/
  sed -e "s|MATERIAL|$P|" -e "s|OUTFILE|$M/plan-review.md|" protocol/plan-review-prompt.txt | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write,Glob" --allowedTools "Read,Write,Glob" --permission-mode acceptEdits --add-dir $M --add-dir $X > $M/plan-review.log 2>&1 &
done
wait
python3 $L/.quota/stripe-scores.py >> $LOG
bash $L/.quota/content-plan-review.sh $(for i in 1 2 3; do echo stripe-$R-$i; done) >> $LOG 2>&1
echo "ended $(date -Is)" >> $LOG

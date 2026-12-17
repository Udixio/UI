#!/bin/bash
# goal-scope.sh <round> [sha]: three full-site runs and three redesign runs on the Stripe client, then a site-scale review of each.
set -u
R=$1; L=/home/joel/udixio-design-lab; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
W=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-check-ref
SHA=${2:-$(git -C $W rev-parse --short=8 HEAD)}
mkdir -p $L/plugins/$SHA && git -C $W archive $SHA plugins/udixio | tar -x -C $L/plugins/$SHA
LOG=$L/.quota/scope-$R.log; echo "round $R plugin $SHA started $(date -Is)" > $LOG
cd $X
for k in site; do
  base=$L/bases/blank-motion-dev; [ $k = redesign ] && base=$L/bases/pavexa-existing
  for i in 1 2 3; do
    n=$k-$R-$i; EFF=medium; REQ=$k; [ $i = 2 ] && EFF=low; [ $i = 3 ] && REQ=home
    node scripts/lab.mjs new $n --from $base --with-package $L/packs/2026-12-17-1e2b7ea8/udixio-design-check-0.0.0.tgz >/dev/null
    node scripts/lab.mjs converse $n --prompt-file protocol/goal/$REQ-request.md --brief protocol/goal/pavexa-stripe-brief.md --max-turns 14 --model opus --effort $EFF --max-minutes 30 --max-budget-usd 1 --setting-sources project,local --plugin-dir $L/plugins/$SHA/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 > $L/.quota/$n-run.log 2>&1 &
  done
done
wait
for k in site; do
  for i in 1 2 3; do
    n=$k-$R-$i; M=$L/reviews/$n; mkdir -p $M/content
    python3 - "$L/$n" "$M" >> $LOG <<'PY'
import json,sys,glob,os
d,m=sys.argv[1:]
out=["# Conversation\n"]; cost=0; dur=0
for f in sorted(glob.glob(d+'/turns/[0-9][0-9].json')):
    j=json.load(open(f)); cost=max(cost,j.get('total_cost_usd',0)); dur+=j.get('duration_ms',0)
    out+=["\n## Agent\n",j.get('result','')]
    s=f.replace('.json','.sim.md')
    if os.path.exists(s): out+=["\n## Client\n",open(s).read()]
open(m+'/conversation.md','w').write('\n'.join(out))
print(os.path.basename(d), 'cost %.2f USD, agent time %.1f min, content files %d'%(cost,dur/60000,len(glob.glob(d+'/project/design/content/*.md'))))
PY
    cp $L/$n/project/design/content/*.md $M/content/ 2>/dev/null; [ -f $L/$n/project/plan.md ] && cp $L/$n/project/plan.md $M/
    [ $i = 3 ] && continue
    if [ $k = redesign ]; then
      mkdir -p $M/existing && cp -r $L/bases/pavexa-existing/src/pages $L/bases/pavexa-existing/src/site $M/existing/
      diff -r $L/bases/pavexa-existing/src $L/$n/project/src > $M/source-changes.diff 2>&1
      case_="a redesign of two sections of the existing site's home page (the request: $X/protocol/goal/redesign-request.md). The source changes the agent made, if any: source-changes.diff"
    else
      case_="a full site of three pages (the request: $X/protocol/goal/site-request.md)"
    fi
    echo "You are an independent reviewer. Read-only, except the one file you write. Never signal or kill a process you did not start, and start none. Follow exactly $X/protocol/site-content-review.md (read it first, whole). The case: $case_. The folder: $M/ (read every file in it). The reference company: Stripe; the site is for Pavexa, Stripe under another name. Its real home page: $X/references/stripe/shots/home/ (page-1440.png, outline-1440.json). Read nothing else. OUTFILE = $M/site-review.md. Write in English. Answer with the json block only." | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write,Glob" --allowedTools "Read,Write,Glob" --permission-mode acceptEdits --add-dir $M --add-dir $X > $M/site-review.log 2>&1 &
  done
done
wait
python3 $L/.quota/scope-scores.py $R >> $LOG
P=$L/site-$R-1/project; echo "maps: $(ls $P/design/site 2>/dev/null | tr '\n' ' ')" >> $LOG; node $P/node_modules/@udixio/design-check/dist/cli.js site-map --project $P >> $LOG 2>&1; echo "site-map exit $?" >> $LOG
echo "ended $(date -Is)" >> $LOG

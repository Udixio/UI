#!/bin/bash
set -u
L=/home/joel/udixio-design-lab; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
W=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-check-ref
SHA=758339a9; n=journal-1; LOG=$L/.quota/journal-1.log; echo "started $(date -Is)" > $LOG
mkdir -p $L/plugins/$SHA && git -C $W archive $SHA plugins/udixio | tar -x -C $L/plugins/$SHA
cd $X; node scripts/lab.mjs new $n --from $L/bases/pavexa-journal --with-package $L/packs/2026-12-17-$SHA/udixio-design-check-0.0.0.tgz >> $LOG 2>&1
P=$L/$n/project
# Two edits by hand while the dev server runs: a customer story added on the Clients page, and a new page.
(cd $P && setsid nohup npx vite --port 5498 --strictPort --host 127.0.0.1 > $L/.quota/journal-vite.log 2>&1 < /dev/null &)
sleep 8
python3 - "$P" <<'PY'
import sys
p=sys.argv[1]+'/src/pages/Customers.tsx'; s=open(p).read()
s=s.replace("const stories = [","const stories = [\n  { name: 'Orno', kind: 'Chaîne de librairies', text: 'Orno a ouvert sa boutique en ligne dans 12 pays en un mois avec Pavexa.' },",1)
open(p,'w').write(s)
open(sys.argv[1]+'/src/pages/Status.tsx','w').write("export function Status() {\n  return <p>Tous les services fonctionnent normalement.</p>;\n}\n")
PY
sleep 3; pkill -f "vite --port 5498"; echo "journal:" >> $LOG; cat $P/.udixio/changes.log >> $LOG
node scripts/lab.mjs converse $n --prompt-file protocol/goal/redesign-request.md --brief protocol/goal/pavexa-stripe-brief.md --max-turns 14 --model opus --effort high --max-minutes 30 --max-budget-usd 14 --setting-sources project,local --plugin-dir $L/plugins/$SHA/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 > $L/.quota/$n-run.log 2>&1
M=$L/reviews/$n; mkdir -p $M/content $M/existing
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
print(os.path.basename(d), 'cost %.2f USD, agent time %.1f min'%(cost,dur/60000))
PY
cp $P/design/content/*.md $M/content/ 2>/dev/null; cp -r $P/design/site $M/site-after; cp -r $L/bases/pavexa-journal/design/site $M/site-before
cp -r $P/src/pages $P/src/site $M/existing/
echo "final site-map:" >> $LOG; node $P/node_modules/@udixio/design-check/dist/cli.js site-map --project $P >> $LOG 2>&1; echo "exit $?" >> $LOG
echo "Orno in content: $(grep -l Orno $M/content/*.md 2>/dev/null | wc -l) files; in maps after: $(grep -l Orno $M/site-after/*.md | wc -l); status map: $(ls $M/site-after | grep -ic status)" >> $LOG
echo "ended $(date -Is)" >> $LOG

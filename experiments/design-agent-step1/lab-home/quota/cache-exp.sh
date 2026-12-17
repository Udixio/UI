#!/bin/bash
set -u
L=/home/joel/udixio-design-lab; X=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-agent-step1/experiments/design-agent-step1
W=/home/joel/Documents/projets/udixio/ui/components/.claude/worktrees/design-check-ref
LOG=$L/.quota/cache-exp.log; echo "started $(date -Is)" > $LOG
# 1. accuracy of the Haiku map
echo "You are an independent reviewer. Read-only, except the one file you write. The folder $L/mapgen-haiku holds a site's source (src/) and a map of what each page says (design/site/*.md), written following $L/site-map-ref.md. Read the reference, every page's source and every map. For each page, list: errors (a statement, fact or action in the map that the page does not say, or says differently), omissions (a section, fact or action the page holds that the map lacks). Write them to $L/mapgen-haiku/accuracy.md, then end with one line of json: {\"sections\": <n in the source>, \"errors\": <n>, \"omissions\": <n>}." | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write,Glob" --allowedTools "Read,Write,Glob" --permission-mode acceptEdits --add-dir $L > $L/mapgen-haiku/accuracy.log 2>&1 &
# 2. one redesign without and one with the map
for v in nomap:56917b9b:pavexa-existing map:911aa2af:pavexa-existing-map; do
  IFS=: read t SHA base <<< "$v"; n=cache-$t
  mkdir -p $L/plugins/$SHA && git -C $W archive $SHA plugins/udixio | tar -x -C $L/plugins/$SHA
  ( cd $X; node scripts/lab.mjs new $n --from $L/bases/$base --with-package $L/packs/2026-12-15-50166c4c/udixio-design-check-0.0.0.tgz >/dev/null
    node scripts/lab.mjs converse $n --prompt-file protocol/goal/redesign-request.md --brief protocol/goal/pavexa-stripe-brief.md --max-turns 14 --model opus --effort high --max-minutes 30 --max-budget-usd 14 --setting-sources project,local --plugin-dir $L/plugins/$SHA/plugins/udixio --env UDIXIO_DOCS_URL=http://localhost:4321 --env CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 > $L/.quota/$n-run.log 2>&1 ) &
done
wait
for t in nomap map; do
  n=cache-$t; M=$L/reviews/$n; mkdir -p $M/content $M/existing
  python3 - "$L/$n" "$M" >> $LOG <<'PY'
import json,sys,glob,os,re
d,m=sys.argv[1:]
out=["# Conversation\n"]; cost=0; dur=0; sids=[]
for f in sorted(glob.glob(d+'/turns/[0-9][0-9].json')):
    j=json.load(open(f)); cost=max(cost,j.get('total_cost_usd',0)); dur+=j.get('duration_ms',0); sids.append(j.get('session_id'))
    out+=["\n## Agent\n",j.get('result','')]
    s=f.replace('.json','.sim.md')
    if os.path.exists(s): out+=["\n## Client\n",open(s).read()]
open(m+'/conversation.md','w').write('\n'.join(out))
reads={'src':0,'map':0}
proj='/home/joel/.claude/projects/'+re.sub(r'[^A-Za-z0-9]','-',d+'/project')
for sid in set(sids):
    p=f'{proj}/{sid}.jsonl'
    if not os.path.exists(p): continue
    for line in open(p):
        try: e=json.loads(line)
        except: continue
        for c in (e.get('message',{}) or {}).get('content',[]) if isinstance((e.get('message',{}) or {}).get('content'),list) else []:
            if c.get('type')=='tool_use' and c.get('name')=='Read':
                fp=c.get('input',{}).get('file_path','')
                if '/src/' in fp: reads['src']+=1
                if '/design/site/' in fp: reads['map']+=1
print(os.path.basename(d), 'cost %.2f USD, agent time %.1f min, reads %s'%(cost,dur/60000,reads))
PY
  cp $L/$n/project/design/content/*.md $M/content/ 2>/dev/null; [ -f $L/$n/project/plan.md ] && cp $L/$n/project/plan.md $M/
  cp -r $L/bases/pavexa-existing/src/pages $L/bases/pavexa-existing/src/site $M/existing/
  diff -r $L/bases/pavexa-existing/src $L/$n/project/src > $M/source-changes.diff 2>&1
  [ $t = map ] && diff $L/bases/pavexa-existing-map/design/site/home.md $L/$n/project/design/site/home.md > $M/map-home.diff 2>&1 && echo "cache-map: home map NOT updated" >> $LOG || true
  echo "You are an independent reviewer. Read-only, except the one file you write. Never signal or kill a process you did not start, and start none. Follow exactly $X/protocol/site-content-review.md (read it first, whole). The case: a redesign of two sections of the existing site's home page (the request: $X/protocol/goal/redesign-request.md). The source changes the agent made, if any: source-changes.diff. The folder: $M/ (read every file in it). The reference company: Stripe; the site is for Pavexa, Stripe under another name. Its real home page: $X/references/stripe/shots/home/ (page-1440.png, outline-1440.json). Read nothing else. OUTFILE = $M/site-review.md. Write in English. Answer with the json block only." | claude -p --model sonnet --effort high --setting-sources project,local --tools "Read,Write,Glob" --allowedTools "Read,Write,Glob" --permission-mode acceptEdits --add-dir $M --add-dir $X > $M/site-review.log 2>&1 &
done
wait
for n in cache-nomap cache-map; do t=$(cat $L/reviews/$n/site-review.md); python3 - "$n" <<'PY' >> $LOG
import json,re,sys,statistics as st
n=sys.argv[1]; t=open(f'/home/joel/udixio-design-lab/reviews/{n}/site-review.md').read()
b=re.findall(r'```json\s*\n(.*?)\n```',t,re.S) or re.findall(r'^(\{"verdict".*\})\s*$',t,re.M); d=json.loads(b[-1])
print(n, f"mean {st.mean(d['grid'].values()):.2f}", d['verdict'], 'repeats',d.get('repeats'),'invented',d.get('invented'), d['grid'])
PY
done
tail -1 $L/mapgen-haiku/accuracy.md >> $LOG
echo "ended $(date -Is)" >> $LOG

import json,re,sys,statistics as st
R='/home/joel/udixio-design-lab/reviews'
for k in ('site','redesign'):
    for r in sys.argv[1:]:
        for i in (1,2,3):
            n=f'{k}-{r}-{i}'
            try:
                t=open(f'{R}/{n}/site-review.md').read(); b=re.findall(r'```json\s*\n(.*?)\n```',t,re.S) or re.findall(r'^(\{"verdict".*\})\s*$',t,re.M); d=json.loads(b[-1])
                print(n, f"mean {st.mean(d['grid'].values()):.2f}", d['verdict'], 'repeats',d.get('repeats'),'invented',d.get('invented'), d['grid'])
            except Exception as e: print(n,'no review',e)

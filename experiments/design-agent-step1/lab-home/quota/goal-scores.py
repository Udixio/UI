import json,re,glob,os,statistics as st
R='/home/joel/udixio-design-lab/reviews'
for r in range(1,11):
    rows=[]
    for k in ['software','restaurant','portfolio']:
        fs=sorted(glob.glob(f'{R}/goal-{r}-{k}/review*.md'))
        ms=[]; crit={}
        for f in fs:
            b=re.findall(r'```json\s*\n(.*?)\n```',open(f).read(),re.S)
            if not b: continue
            g=json.loads(b[-1])['grid']; ms.append(st.mean(g.values()))
            for c,v in g.items(): crit.setdefault(c,[]).append(v)
        if ms: rows.append((k,st.mean(ms),max(ms)-min(ms),{c:st.mean(v) for c,v in crit.items()}))
    if not rows: continue
    print(f'round {r}: mean {st.mean(x[1] for x in rows):.2f} | '+' | '.join(f'{k} {m:.2f} (spread {s:.2f})' for k,m,s,_ in rows))
    cs={c:st.mean(x[3][c] for x in rows) for c in rows[0][3]}
    print('   '+' '.join(f'{c} {v:.1f}' for c,v in cs.items()))

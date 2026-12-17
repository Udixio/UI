import json,re,glob,statistics as st
R='/home/joel/udixio-design-lab/reviews'
def last_json(t):
    b=re.findall(r'```json\s*\n(.*?)\n```',t,re.S)
    return json.loads(b[-1]) if b else None
rounds=sorted({int(p.split('/')[-1].split('-')[1]) for p in glob.glob(R+'/pavexa-[0-9]*-[0-9]')}|{8,9})
for r in rounds:
    fs=sorted(glob.glob(f'{R}/pavexa-{r}-*'))+([f'{R}/goal-{r}-software'] if glob.glob(f'{R}/goal-{r}-software/faults.md') else [])
    rows=[]
    for d in fs:
        try: f=last_json(open(d+'/faults.md').read())
        except Exception: f=None
        try: p=last_json(open(d+'/plan-review.md').read())
        except Exception: p=None
        rows.append((d.split('/')[-1],f,p))
    for name,f,p in rows:
        fl=f"asked {f['asked']}/{f['facts']} on page {f['on_page']} invented {f['invented']} doubts {f['doubts']}/6" if f else 'no fault count'
        pl=f"plan grid {st.mean(p['grid'].values()):.2f} ({p['verdict']})" if p else 'no plan review'
        print(f'{name}: {fl} | {pl}')

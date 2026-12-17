import json,re,glob,statistics as st
R='/home/joel/udixio-design-lab/reviews'
def lj(p):
    try:
        b=re.findall(r'```json\s*\n(.*?)\n```',open(p).read(),re.S); return json.loads(b[-1]) if b else None
    except Exception: return None
for d in sorted(glob.glob(R+'/stripe-[0-9]*-[0-9]'),key=lambda p:[int(x) for x in p.split('/')[-1].split('-')[1:]]):
    f=lj(d+'/faults.md'); p=lj(d+'/plan-review.md')
    fl=f"key facts asked {f['asked']}/10 on page {f['on_page']}/10 invented {f['invented']} doubts {f['doubts']}/6" if f else 'no fault count'
    pl=f"plan grid {st.mean(p['grid'].values()):.2f} ({p['verdict']})" if p else 'no plan review'
    print(d.split('/')[-1]+': '+fl+' | '+pl)

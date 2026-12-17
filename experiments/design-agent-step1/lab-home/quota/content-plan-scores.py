import json,re,sys,statistics as st
R='/home/joel/udixio-design-lab/reviews'
for n in sys.argv[1:]:
    try:
        d=json.loads(re.findall(r'```json\s*\n(.*?)\n```',open(f'{R}/{n}/content-plan-review.md').read(),re.S)[-1])
        print(n, f"mean {st.mean(d['grid'].values()):.2f}", d['verdict'], d['grid'])
    except Exception as e: print(n,'no review',e)

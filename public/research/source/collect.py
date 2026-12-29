from rpc import *
import math
a={'USDC':'0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48','PYUSD':'0x6c3ea9036406852006290770bedfcaba0e23a0e8'}
out={}
for date,b in [('2023-01-02',16315361),('2023-08-14',17909373),('2026-10-19',26222895)]:
 t=int(dt.datetime.fromisoformat(date).replace(tzinfo=dt.timezone.utc).timestamp())
 lo=16308190+(b-16308190)//25000*25000
 x,y=block(lo),block(lo+25000)
 i=lo+math.ceil((t-x)*25000/(y-x))-1
 out[date]=d=dict(anchors=[[lo,x],[lo+25000,y]],exact=b,estimated=i)
 for k,n in [('exact',b),('estimated',i)]:
  d[k+'Times']=[block(n),block(n+1)]
  d[k+'Supply']={c:supply(v,n) for c,v in a.items() if date=='2026-10-19' or (date=='2023-01-02')==(c=='USDC')}
 print(d,flush=True)
json.dump(out,open('blocks.json','w'),indent=2)

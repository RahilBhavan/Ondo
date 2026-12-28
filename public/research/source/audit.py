"""From this directory run python3 audit.py. Inputs are frozen, USD rounded only at display."""
import json,datetime as dt,statistics as st,csv,hashlib
from pathlib import Path
def read(name):return json.loads(Path(name+'.json').read_text())
def save(name,rows):
 with open(name+'.csv','w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
events=read('issuance')
supply=read('supply-by-chain')['rows']
rates=read('rates')
blocks=read('blocks')
end='2026-10-19'
R=events['rows']
assert len(set((r['week'],r['asset']) for r in R))==len(R)
A='USDC USDT PYUSD BUIDL OUSG USDY'.split()
def net(r):return r['mintUsd']-r['redeemUsd']
def total(r,k):return sum(x[k] for x in r)
coverage=[]
for a in A:
 rows=[r for r in R if r['asset']==a and r['week']<end]
 m,b,c,d=[total(rows,k) for k in ['mintUsd','redeemUsd','bridgeMintUsd','bridgeRedeemUsd']]
 assert all(0<=r['bridgeMintUsd']<=r['mintUsd'] and 0<=r['bridgeRedeemUsd']<=r['redeemUsd'] for r in rows)
 assert a=='USDC' or c+d==0
 coverage.append(dict(asset=a,firstBucket=rows[0]['week'],lastActive=rows[-1]['week'],activeWeeks=len(rows),rawMint=m,rawBurn=b,cctpMint=c,cctpBurn=d,mint=m-c,burn=b-d,gross=m+b-c-d,net=m-b-c+d))
save('coverage',coverage)
print(*coverage,sep='\n')
print({k:total(coverage,k) for k in list(coverage[0])[4:]})
out=[]
for a,start in [('USDC','2023-01-02'),('PYUSD','2023-08-14')]:
 eth={r['week']:r['supplyUsd'] for r in supply if r['asset']==a and r['chain']=='Ethereum'}
 first=min(k for k,v in eth.items() if v>0)
 rows=[r for r in R if r['asset']==a]
 old=sum(map(net,rows)); legacy=eth[end]-eth[first]
 tail=sum(net(r) for r in rows if r['week']>=end)
 early=sum(net(r) for r in rows if r['week']<start)
 aligned=old-tail-early
 circ=eth[end]-eth[start]
 def change(key):return (blocks[end][key+'Supply'][a]-blocks[start][key+'Supply'][a])/1e6
 match=change('estimated');exact=change('exact')
 for date in [start,end]:
  t=int(dt.datetime.fromisoformat(date).replace(tzinfo=dt.timezone.utc).timestamp())
  x,y=blocks[date]['exactTimes'];assert x<t<=y
 assert abs(match-aligned)<len(rows)
 assert abs(exact-match-(sum(x['micro'] for x in read('delta'))/1e6 if a=='USDC' else 0))<1e-5
 out.append(dict(asset=a,legacyStart=first,legacyLogs=old,legacyCirculating=legacy,legacyGap=old-legacy,absolutePct=100*abs(old-legacy)/legacy,start=start,endExclusive=end,removeTail=-tail,removeEarly=-early,changeBaseline=eth[start]-eth[first],alignedLogs=aligned,circulatingChange=circ,alignedGap=aligned-circ,contractAtBucketCuts=match,logsMinusContract=round(aligned-match,6),boundaryCorrection=round(exact-match,6),contractAtExactCuts=exact,unexplainedContractMinusCirculating=round(exact-circ,6)))
save('bridge',out);print(*out,sep='\n')
D=dt.date.fromisoformat
def shift(w,n):return str(D(w)+dt.timedelta(weeks=n))
def monday(w):return str(D(w)-dt.timedelta(days=D(w).weekday()))
cuts=[monday(r['date']) for r in rates['changes'] if r['to']<r['from'] and r['date']>='2023']
eps=[(min(c),shift(max(c),5)) for y in ['2024','2025'] for c in [[d for d in cuts if d.startswith(y)]]]
tests=[]
for a in A:
 for fraction in ([0,.01] if a=='BUIDL' else [0]):
  if a in A[:3]:
   s={}
   for r in supply:
    if r['asset']==a:s[r['week']]=s.get(r['week'],0)+r['supplyUsd']
   vals={w:s[shift(w,1)]-v for w,v in s.items() if v and w<end and shift(w,1) in s}
  else:
   vals={r['week']:net(r)-fraction*r['mintUsd'] for r in R if r['asset']==a and r['week']<end}
   w=min(vals)
   while w<end:vals.setdefault(w,0);w=shift(w,1)
  for l,h in eps:
   for offset in [0,1]:
    lo=shift(l,offset); n=(D(h)-D(lo)).days//7
    def avg(w):return st.mean(vals[shift(w,j)] for j in range(n))
    if lo not in vals:continue
    controls=[]; w=min(vals)
    while shift(w,n)<=end:
     if all(shift(w,n)<=shift(x,-12) or w>=y for x,y in eps):
      controls.append((w,avg(w)));w=shift(w,n)
     else:w=shift(w,1)
    tests.append(dict(asset=a,assumedDividendFraction=fraction,start=lo,endExclusive=h,weeks=n,weeklyNet=round(avg(lo)),fullMean=round(st.mean(vals.values())),controlMean=round(st.mean(x for _,x in controls)) if controls else '',controls=len(controls),controlStarts=' '.join(x for x,_ in controls)))
save('episodes',tests)
for x in tests:print(x['asset'],x['start'],x['weeklyNet'],x['controlMean'],x['controls'])

# Same definitions as the dashboard, implemented independently.
weekly=[]
timing=[]
for asset in A:
  events_by_week={x['week']:x for x in R if x['asset']==asset and x['week']<end}
  balances={}
  gaps={}
  if asset in A[:3]:
    chains={}
    for x in supply:
      if x['asset']!=asset:continue
      w=x['week']
      balances[w]=balances.get(w,0)+x['supplyUsd']
      by_week=chains.setdefault(x['chain'],{})
      assert w not in by_week
      by_week[w]=x['supplyUsd']
    for name,observations in chains.items():
      w=min(observations)
      while w<max(observations):
        if w not in observations:gaps.setdefault(w,[]).append(name)
        w=shift(w,1)
  w=min(balances or events_by_week)
  cumulative=0
  while w<end:
    nxt=shift(w,1)
    if balances:
      assert nxt in balances
      change=balances[nxt]-balances[w]
      scope='reported all-chain circulating change'
    else:
      change=net(events_by_week[w]) if w in events_by_week else 0
      scope='Ethereum event net'
    cumulative+=change
    weekly.append(dict(asset=asset,week=w,netUsd=change,endExclusive=nxt,cumulativeUsd=cumulative,
      scope=scope,openingGaps='|'.join(sorted(gaps.get(w,[]))),closingGaps='|'.join(sorted(gaps.get(nxt,[]))),
      eventRowPresent=asset not in A[:3] and w in events_by_week if not balances else 'n/a'))
    w=nxt
  if asset in ['USDC','USDT']:
    for date in ['2023-03-11','2025-07-18']:
      w=monday(date)
      for label,offset in [('prior',-4),('including event week',0),('next Monday',1)]:
        start=shift(w,offset)
        close=shift(start,4)
        timing.append(dict(asset=asset,date=date,window=label,start=start,endExclusive=close,weeklyUsd=(balances[close]-balances[start])/4))
save('weekly',weekly)
save('timing',timing)

# Sensitivity only. Carry through interior holes, never before launch or after the last report.
checks=[]
for asset in A[:3]:
  chains={}
  for r in supply:
    if r['asset']==asset:chains.setdefault(r['chain'],{})[r['week']]=r['supplyUsd']
  extra={}
  for obs in chains.values():
    w=min(obs)
    while w<max(obs):
      if w not in obs:
        obs[w]=obs[shift(w,-1)]
        extra[w]=extra.get(w,0)+obs[w]
      w=shift(w,1)
  for r in weekly:
    if r['asset']==asset:
      delta=extra.get(r['endExclusive'],0)-extra.get(r['week'],0)
      checks.append(dict(asset=asset,week=r['week'],reported=r['netUsd'],assumedCarry=r['netUsd']+delta,difference=delta))
save('sensitivity',checks)

from decimal import Decimal
u=read('usdt')
start='2023-01-02'
assert u['startBlock']==blocks[start]['exact'] and u['endBlock']==blocks[end]['exact']
log=u['events']
assert len({(x['block'],x['index']) for x in log})==len(log)
prev=u['startBlock']
for lo,hi,n in u['windows']:
  assert lo==prev+1 and lo<=hi and sum(lo<=x['block']<=hi for x in log)==n
  prev=hi
assert prev==u['endBlock'] and sum(n for _,_,n in u['windows'])==len(log)
assert all(e['kind'] in ('issue','redeem','destroyed') and e['micro']>=0 for e in log)
def amount(k):return sum(e['micro'] for e in log if e['kind']==k)
def usd(m):return Decimal(m)/1000000
issue=usd(amount('issue')-amount('redeem'))
destroyed=usd(amount('destroyed'))
contract=usd(u['closingMicro']-u['openingMicro'])
eth={r['week']:r['supplyUsd'] for r in supply if r['asset']=='USDT' and r['chain']=='Ethereum'}
circ=eth[end]-eth[start]
print(issue,destroyed,contract,circ,contract-issue+destroyed)
assert issue==coverage[1]['net'] and contract==issue-destroyed
save('usdt-bridge',[dict(start=start,endExclusive=end,issueLessRedeemUsd=issue,destroyedUsd=destroyed,
 contractChangeUsd=contract,circulatingChangeUsd=circ,contractLessCirculatingUsd=contract-circ,
 eventsLessCirculatingUsd=issue-circ,issueCount=sum(e['kind']=='issue' for e in log),
 redeemCount=sum(e['kind']=='redeem' for e in log),destroyedCount=sum(e['kind']=='destroyed' for e in log))])
tail=read('usdt-tail')
assert tail['lastEventBlock']==max(e['block'] for e in log if e['kind']!='destroyed')
stamp=dt.datetime.fromtimestamp(tail['timestamp'],dt.timezone.utc)
assert stamp.isoformat()==tail['utc'] and monday(stamp.date().isoformat())==coverage[1]['lastActive']
assert usd(amount('issue'))==coverage[1]['rawMint'] and usd(amount('redeem'))==coverage[1]['rawBurn']
sample=read('sample')
providers=list(sample['mintThenBurn'].values())
assert sample['last']-sample['first']+1==1500 and len(providers)==2 and providers[0]==providers[1]
assert [r['count'] for r in providers[0]]==[913,501]

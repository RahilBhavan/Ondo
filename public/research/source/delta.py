from probe import *
out=[]
for t in topics[1:3]:
 for x in logs('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',t,26222894,26222895):
  out.append(dict(block=int(x['blockNumber'],16),index=int(x['logIndex'],16),side='mint' if t==topics[1] else 'redeem',micro=int(x['data'],16),minter='0x'+x['topics'][1][-40:]))
print(out);json.dump(out,open('delta.json','w'),indent=2)

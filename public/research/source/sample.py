"""Independent spot check of one 1,500-block USDC range. Retain counts and digests only."""
import hashlib,json,urllib.request
from pathlib import Path
lo,hi=26221396,26222895
topics=json.loads(Path('selectors.json').read_text())[1:3]
def check(url,topic):
    query=dict(address='0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',topics=[topic],fromBlock=hex(lo),toBlock=hex(hi))
    body=json.dumps(dict(jsonrpc='2.0',id=1,method='eth_getLogs',params=[query])).encode()
    req=urllib.request.Request(url,body,headers={'Content-Type':'application/json'})
    rows=json.load(urllib.request.urlopen(req,timeout=45))['result']
    keys=sorted((r['blockHash'],int(r['logIndex'],16),r['transactionHash'],r['topics'],r['data']) for r in rows)
    assert keys and len(set(k[:2] for k in keys))==len(keys)
    return dict(count=len(keys),digest=hashlib.sha256(json.dumps(keys).encode()).hexdigest())
urls=['https://gateway.tenderly.co/public/mainnet','https://ethereum.reth.rs/rpc']
result={url:[check(url,t) for t in topics] for url in urls}
print(result)
assert result[urls[0]]==result[urls[1]]
Path('sample.json').write_text(json.dumps(dict(first=lo,last=hi,mintThenBurn=result),indent=2)+'\n')

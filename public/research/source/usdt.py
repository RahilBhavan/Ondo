"""Run in a separate copy. Reconstruct USDT supply changes without retaining account IDs."""
from concurrent.futures import ThreadPoolExecutor
import json
import time
import urllib.request
from pathlib import Path
from rpc import supply

TOKEN = '0xdac17f958d2ee523a2206206994597c13d831ec7'
URL = 'https://ethereum.reth.rs/rpc'
TOPICS = json.loads(Path('usdt-topics.json').read_text())
KINDS = ['issue', 'redeem', 'destroyed']
START, END = 16315361, 26222895

def read(lo, hi):
    query = dict(address=TOKEN, fromBlock=hex(lo), toBlock=hex(hi), topics=[TOPICS])
    req = urllib.request.Request(URL, json.dumps(dict(id=1,jsonrpc='2.0',method='eth_getLogs',params=[query])).encode(),headers={'Content-Type':'application/json'})
    for attempt in range(4):
        try:
            response = json.load(urllib.request.urlopen(req, timeout=30))
            if 'error' in response:
                raise ValueError(response['error'])
            return response['result']
        except Exception:
            if attempt == 3: raise
            time.sleep(2**attempt)

def chunk(lo):
    hi = min(lo+99999, END)
    folder = Path('.usdt-cache')
    folder.mkdir(exist_ok=True, mode=0o700)
    path = folder / str(lo)
    if path.exists():
        return json.loads(path.read_text())
    rows = read(lo, hi)
    tmp = path.with_suffix('.partial')
    tmp.write_text(json.dumps(rows))
    tmp.replace(path)
    return rows

def scan():
    seen = {}
    windows = []
    starts = range(START+1, END+1, 100000)
    with ThreadPoolExecutor(2) as pool:
      for lo, rows in zip(starts, pool.map(chunk, starts)):
        hi = min(lo+99999, END)

        for r in rows:
            block = int(r['blockNumber'],16)
            assert lo <= block <= hi and r['address'].lower() == TOKEN and not r.get('removed')
            kind = KINDS[TOPICS.index(r['topics'][0])]
            key = (block,int(r['logIndex'],16))
            event = dict(block=block,index=key[1],kind=kind,micro=int(r['data'][-64:],16))
            if key in seen and event != seen[key]: raise ValueError('conflict')
            seen[key] = event
        windows.append([lo,hi,len(rows)])
        print(lo,hi,len(rows),flush=True)
        time.sleep(.12)
    events = [seen[k] for k in sorted(seen)]
    before, after = supply(TOKEN,START), supply(TOKEN,END)
    totals = {k:sum(e['micro'] for e in events if e['kind']==k) for k in KINDS}
    print(before,after,totals,after-before-totals['issue']+totals['redeem']+totals['destroyed'])
    report = dict(startBlock=START,endBlock=END,openingMicro=before,closingMicro=after,windows=windows,events=events)
    Path('usdt.json').write_text(json.dumps(report,indent=2)+'\n')

if __name__ == '__main__': scan()

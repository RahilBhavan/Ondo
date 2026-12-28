import urllib.request as u,json,datetime as dt
def rpc(m,p):
 for host in ['gateway.tenderly.co/public/mainnet']:
  try:
   d=json.load(u.urlopen(u.Request('https://'+host,json.dumps(dict(jsonrpc='2.0',id=1,method=m,params=p)).encode(),headers={'Content-Type':'application/json'}),timeout=12))
   if d.get('result')!=None:return d['result']
   print(host,d,flush=True)
  except Exception as e:print(host,e,flush=True)
 raise RuntimeError(m)
def block(n):return int(rpc('eth_getBlockByNumber',[hex(n),False])['timestamp'],16)
def supply(a,n):return int(rpc('eth_call',[{'to':a,'data':'0x18160ddd'},hex(n)]),16)

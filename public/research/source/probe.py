from rpc import *
import collections
def logs(a,topic,b,e):return rpc('eth_getLogs',[dict(address=a,topics=[topic],fromBlock=hex(b),toBlock=hex(e))])
topics=json.load(open('selectors.json'))

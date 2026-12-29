from rpc import *
for b in [16315361,26222895]:
 print('USDC balanceOf',b,int(rpc('eth_call',[dict(to='0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',data='0x70a08231'+'0'*24+'55fe002aeff02f77364de339a1292923a15844b8'),hex(b)]),16)/1e6)

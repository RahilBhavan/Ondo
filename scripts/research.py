"""Build the frozen research release and verify that the package can be reproduced offline."""
import csv
import hashlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
site = root/'public/research'
src = site/'source'
check = '--check' in sys.argv
def output(file, data):
    if isinstance(data,str): data=data.encode()
    if check:
        if not file.exists() or file.read_bytes()!=data: raise ValueError('Stale file: '+str(file))
    else: file.write_bytes(data)
def sha(data): return hashlib.sha256(data).hexdigest()
def table(name):
    with open(src/(name+'.csv')) as f: return list(csv.DictReader(f))
def dollars(v,unit=1e9,places=2):
    return ('−' if v<0 else '+' if v>0 else '')+f'${abs(v)/unit:,.{places}f}'+('B' if unit==1e9 else 'M')
def body(rows):
    return ''.join('<tr><th scope="row">'+row[0]+'</th>'+''.join('<td>'+x+'</td>' for x in row[1:])+'</tr>' for row in rows)

for name in ['issuance.json','rates.json','supply-by-chain.json']:
    assert (root/'src/data'/name).read_bytes()==(src/name).read_bytes(),name
with tempfile.TemporaryDirectory(dir=root) as temp:
    work=Path(temp)
    for p in src.iterdir():
        if p.suffix in ['.json','.py']: shutil.copy(p,work)
    subprocess.run([sys.executable,'audit.py'],cwd=work,check=True,stdout=subprocess.DEVNULL)
    for p in work.glob('*.csv'): output(src/p.name,p.read_bytes())

files=sorted(p for p in src.iterdir() if p.is_file() and p.name!='SHA256SUMS')
manifest=''.join(f'{sha(p.read_bytes())}  {p.name}\n' for p in files)
output(src/'SHA256SUMS',manifest)
version=sha(manifest.encode())[:12]
buf=io.BytesIO()
with zipfile.ZipFile(buf,'w') as z:
    for p in files+[src/'SHA256SUMS',site/'LICENSE.txt']:
        z.writestr(zipfile.ZipInfo(p.name),p.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
if check:
    with zipfile.ZipFile(site/'evidence.zip') as z:
        assert z.testzip() is None
        assert sorted(z.namelist())==sorted(p.name for p in files+[src/'SHA256SUMS',site/'LICENSE.txt'])
        for name in z.namelist(): assert z.read(name)==(site/name if name=='LICENSE.txt' else src/name).read_bytes()
else: output(site/'evidence.zip',buf.getvalue())
rows=table('coverage')
assets={r['asset']:{k:int(r[k]) for k in ['rawMint','rawBurn','cctpMint','cctpBurn','mint','burn','net','gross']} for r in rows}
usdc=assets['USDC']
raw=usdc['rawMint']-usdc['rawBurn']
bridge=usdc['cctpMint']+usdc['cctpBurn']
gross=sum(x['gross'] for x in assets.values())
net=sum(x['net'] for x in assets.values())
without=net-assets['USDT']['net']
adjustment=usdc['cctpMint']-usdc['cctpBurn']
assert raw>0>usdc['net'] and without<0<net and raw-adjustment==usdc['net']
tether=table('usdt-bridge')[0]
july=[round(float(r['weeklyUsd'])/1e6) for r in table('timing') if r['date']=='2025-07-18' and r['asset']=='USDC']
assert july[1]<july[0]<july[2]
example=next(x for x in json.loads((src/'issuance.json').read_text())['rows'] if x['asset']=='USDC' and x['week']=='2026-10-12')
m,b,c,d=(example[k] for k in ['mintUsd','redeemUsd','bridgeMintUsd','bridgeRedeemUsd'])
release=dict(version=version,endExclusive='2026-10-19',gross=gross,net=net,netExUsdt=without,rawUsdc=raw,adjustedUsdc=usdc['net'],cctpGross=bridge,cctpNet=adjustment,julyMillions=july,usdt=tether)
output(site/'release.json',json.dumps(release,indent=2)+'\n')
def signed(v):
    return ('−' if v<0 else '+' if v>0 else '')+f'{abs(v)/1e6:,.2f}'
reconcile=table('bridge')
compare=[]
for label,k in [('Original gap','legacyGap'),('Drop partial last week','removeTail'),('Drop early events','removeEarly'),
                ('Move opening balance','changeBaseline'),('Aligned gap','alignedGap'),('Exact block timing','boundaryCorrection'),
                ('Contract less circulating','unexplainedContractMinusCirculating')]:
    compare.append([label]+[signed(float(r[k]))+(f" ({float(r['absolutePct']):.1f}%)" if k=='legacyGap' else '') for r in reconcile])
fund=assets['BUIDL']
data=dict(bridgeTable=body(compare),fundNet=dollars(fund['net'],1e6).lstrip('+'),
          fundLess=dollars(fund['net']-.01*fund['mint'],1e6).lstrip('+'),
          usdtPct=f"{100*float(tether['eventsLessCirculatingUsd'])/float(tether['circulatingChangeUsd']):.1f}%",
          version=version,raw=dollars(raw),adjusted=dollars(usdc['net']),shift=dollars(adjustment),
          bridge=f'${bridge/1e9:.1f}B',gross=f'${gross/1e12:.3f}T',net=dollars(net),without=dollars(without),
          rawGross=f'${(gross+bridge)/1e12:.3f}T',share=f'{100*bridge/(gross+bridge):.1f}%',
          usdcShare=f'{100*usdc["gross"]/gross:.1f}%',mint=f'${usdc["cctpMint"]/1e9:.2f}B',burn=f'${usdc["cctpBurn"]/1e9:.2f}B',
          before=str(july[0]),during=str(july[1]),after=str(july[2]),
          issue=dollars(int(tether['issueLessRedeemUsd'])),circ=dollars(float(tether['circulatingChangeUsd'])),
          destroyed=f'${float(tether["destroyedUsd"])/1e6:.2f}M',gap=dollars(float(tether['contractLessCirculatingUsd'])),
          contract=dollars(float(tether['contractChangeUsd'])),usdtDiff=dollars(float(tether['eventsLessCirculatingUsd'])),
          table=body([[r['asset']]+[f'{int(r[k])/1e6:,.1f}'.replace('-','−') for k in ['mint','burn','net']] for r in rows]),
          bars=''.join(f'<div class="row"><span>{label}</span><b>{dollars(value)}</b></div><div aria-hidden="true" class="axis"><i style="left:{50+min(0,value/5e8):.5f}%;width:{abs(value/5e8):.5f}%"></i></div>' for label,value in [('Including CCTP',raw),('Excluding CCTP',usdc['net'])]),
          example=body([[name,f'{v:,}'] for name,v in [('Mints',m),('Burns',b),('CCTP mints',c),('CCTP burns',d),('Chain net',m-b),('Adjusted net',m-b-c+d)]]))
assert max(abs(raw),abs(usdc['net']))<=25e9
html=(root/'scripts/research.html').read_text()
for key,value in data.items(): html=html.replace('{{'+key+'}}',value)
assert '{{' not in html
output(site/'index.html',html)
print('Evidence',version,'gross',gross,'net',net,'USDC',raw,usdc['net'])

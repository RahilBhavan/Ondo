"""Check the timestamp of the last Issue or Redeem against the weekly input."""
import json,datetime as dt
from pathlib import Path
from rpc import block
data=json.load(open('usdt.json'))
last=max(e['block'] for e in data['events'] if e['kind']!='destroyed')
stamp=block(last)
record=dict(lastEventBlock=last,timestamp=stamp,utc=dt.datetime.fromtimestamp(stamp,dt.timezone.utc).isoformat())
print(record)
Path('usdt-tail.json').write_text(json.dumps(record,indent=2)+'\n')

// Synthetic fault cases exercise behavior, never business results.
import assert from 'node:assert/strict';
import { indexSupply } from './supplyIndex';
import { coverage, SUPPLY_SOURCES, buildRows, stellarSupply } from './chainSupply';
import { combinedSource } from './dataSource';
import { singleFlight } from './prices';
import { eventWindow, netSeries, ASSETS, missingChains } from './issuance';
import { observationDate } from './benchmark';
import { LAST_GOOD } from './lastGood';
import { FLOW_CONTRACTS } from './flowEvents';
import supply from '../data/supply-by-chain.json';
import issuance from '../data/issuance.json';
import { readFileSync } from 'node:fs';

const partial = LAST_GOOD.chainTvl.slice(1);
assert.equal(coverage([]).total,null);
assert.equal(coverage([]).subtotal,null);
assert.equal(combinedSource([]),'unavailable');
assert.equal(coverage(partial).complete,false);
assert.equal(coverage(partial).total,null);
assert.equal(coverage([...partial,partial[0]]).complete,false);
const readings = SUPPLY_SOURCES.map((_,i):PromiseSettledResult<number> => i===0 ? {status:'rejected',reason:'synthetic outage'} : {status:'fulfilled',value:1});
const gaps=buildRows(SUPPLY_SOURCES,readings,{OUSG:1,USDY:1,asOf:'test',source:'test'},[],'test');
assert.equal(coverage(gaps).subtotal,14);
assert.ok(gaps.every(r=>r.pctOfTotal===null && r.priceAsOf==='test'));
assert.throws(()=>stellarSupply({}));
assert.equal(observationDate([{date:1704067200}]),'2024-01-01T00:00:00.000Z');
assert.throws(()=>observationDate([{}]));
for (const row of LAST_GOOD.weeklyFlows) {
  const expected=FLOW_CONTRACTS.filter(c=>c.token===row.token && (row.token==='USDY' || (c.retired ? row.week<'2025-05-05' : row.week>='2025-03-31')));
  const links=row.sources ?? [row.source];
  assert.equal(expected.length,links.length);
  assert.ok(expected.every(c=>links.some(link=>link.includes(c.address))));
  if(row.week<'2026-10-19') {
    const match=issuance.rows.find(x=>x.week===row.week && x.asset===row.token);
    assert.equal(Math.round(row.mintVolumeUsd),match?.mintUsd ?? 0);
    assert.equal(Math.round(row.redeemVolumeUsd),match?.redeemUsd ?? 0);
  }
}
assert.throws(()=>indexSupply([supply.rows[0],supply.rows[0]]),/Duplicate/);
assert.throws(()=>indexSupply(supply.rows.filter(r=>r.week!=='2026-10-12')).changes('USDC','2026-10-12'),/Missing Monday/);
assert.ok(missingChains('USDC','2024-07-29').includes('Sui'));
const july=eventWindow('USDC','2025-07-18');
assert.equal(july.before,523989611);
assert.equal(july.after,389244036.5);
assert.equal(july.nextMonday,961113296.75);
const csv = readFileSync('public/research/source/weekly.csv','utf8').trim().split('\n').slice(1);
const reference = ASSETS.flatMap(({id}) => netSeries(id).map(r=>[id,r.week,String(r.net)]));
assert.deepEqual(csv.map(line=>line.split(',').slice(0,3)),reference);
async function testCache(){
  let calls=0;
  const read=singleFlight(async()=>{calls++; if(calls===1) throw Error('fixture');return calls;});
  const first=await Promise.allSettled([read(),read()]);
  assert.ok(first.every(r=>r.status==='rejected'));
  assert.equal(calls,1);
  assert.deepEqual(await Promise.all([read(),read()]),[2,2]);
  console.log('Integrity checks passed, including',reference.length,'weekly deltas');
}
testCache().catch(err=>{console.error(err);process.exitCode=1;});

import { formatDate,formatUsdCompact } from './format';
assert.equal(formatUsdCompact(96_000_000),'$96M');
assert.equal(formatUsdCompact(-148_000),'-$148K');
assert.equal(formatDate('2026-10-19T00:00:00.000Z'),'Oct 19, 2026');

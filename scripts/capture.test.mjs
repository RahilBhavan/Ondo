// Synthetic fixtures exercise errors without touching real snapshots or RPC providers.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { captureDate, checkedLogs, checkpoint, finish, validateRanges, writeAtomic, assets } from './capture-guard.mjs';

for(const args of [[],['USDC'],['2026-10-19','USDC'],['2026-10-18'],['2099-01-05']]) assert.throws(()=>captureDate(args));
const end=captureDate(['2026-10-19']);
const log={blockNumber:'0x2',blockHash:'test',logIndex:'0x1',transactionHash:'synthetic',address:'test',topics:['t'],data:'0x01'};
const check=rows=>checkedLogs(rows,1,3,'test',['t']);
assert.equal(check([log,log]).length,1);
for(const change of [{data:'0x02'},{blockNumber:'0x4'},{removed:true},{address:'other'},{topics:['y']}])
  assert.throws(()=>check([log,{...log,...change}]));
const root=mkdtempSync(join(process.cwd(),'.capture-test-'));
try {
  const stage=join(root,'stage'),dest=join(root,'complete');
  mkdirSync(stage);
  const header={asOf:end,endExclusive:end};
  const ranges=Array.from({length:16},(_,i)=>({lo:1,hi:2,address:'synthetic',topics:[i],count:1}));
  const events={...header,startBlock:1,headBlock:2,headHash:'test',ranges,rows:assets.map(asset=>({asset,week:'2026-10-12',mintUsd:1,redeemUsd:1,mintCount:1,redeemCount:1,bridgeMintUsd:0,bridgeRedeemUsd:0})),audit:Object.fromEntries(assets.flatMap(a=>[[a+':mint',1],[a+':redeem',1]]))};
  validateRanges(events);
  assert.throws(()=>validateRanges({...events,headBlock:3}));
  assert.throws(()=>validateRanges({...events,ranges:ranges.slice(1)}));
  writeAtomic(join(stage,'issuance.json'),events);
  const rows=[];
  for(let t=Date.parse('2023-01-02');t<=Date.parse(end);t+=604800000)
    for(const asset of assets.slice(0,3)) rows.push({asset,supplyUsd:1,chain:'Ethereum',week:new Date(t).toISOString().slice(0,10)});
  writeAtomic(join(stage,'supply-by-chain.json'),{...header,rows});
  assert.throws(()=>finish(stage,dest,end)); // interrupted before rates
  assert.ok(!existsSync(dest));
  const series=[];
  for(let t=Date.parse('2023-01-01');t<=Date.parse(end);t+=86400000)
    series.push({date:new Date(t).toISOString().slice(0,10),value:3});
  writeAtomic(join(stage,'rates.json'),{...header,upper:series.filter((_,i)=>i!==50),effective:series});
  assert.throws(()=>finish(stage,dest,end),/Incomplete rates/);
  writeAtomic(join(stage,'rates.json'),{...header,upper:series,effective:series});
  for(const invalid of [rows.slice(1),[...rows,rows[0]],[...rows,{...rows[0],supplyUsd:null}]]) {
    writeAtomic(join(stage,'supply-by-chain.json'),{...header,rows:invalid});
    assert.throws(()=>finish(stage,dest,end));
    assert.ok(!existsSync(dest));
  }
  writeAtomic(join(stage,'supply-by-chain.json'),{...header,rows});
  finish(stage,dest,end);
  assert.equal(JSON.parse(readFileSync(join(dest,'manifest.json'))).endExclusive,end);
  assert.deepEqual(await checkpoint(root,'test',async()=>[1]),[1]);
  assert.deepEqual(await checkpoint(root,'test',async()=>{throw Error('unexpected fetch')}),[1]);
} finally {rmSync(root,{recursive:true});}
console.log('Synthetic capture checks passed');

// Run both collectors through the public entry point with synthetic inputs.
import { spawnSync } from 'node:child_process';
const base=mkdtempSync(join(process.cwd(),'.capture-cli-'));
try {
  const run=fail=>spawnSync(process.execPath,['scripts/capture.mjs',end],{
    encoding:'utf8',env:{...process.env,ONDO_CAPTURE_DIR:base,FAIL_RATES:fail?'yes':'',
      NODE_OPTIONS:'--import=./scripts/fixture-provider.mjs'}
  });
  const failed=run(true);
  assert.match(failed.stderr,/503/);
  assert.ok(!existsSync(join(base,end)));
  const success=run(false);
  assert.equal(success.status,0,success.stderr);
  const read=name=>JSON.parse(readFileSync(join(base,end,name+'.json')));
  assert.equal(read('manifest').review,'pending');
  const events=read('issuance');
  assert.equal(events.ranges.length,16);
  assert.ok(events.ranges.every(r=>r.count===1));
  assert.equal(events.bounds.at(-1).right.time,Date.parse(end)/1000);
  assert.match(run(false).stderr,/already exists/);
} finally {rmSync(base,{recursive:true});}
console.log('Synthetic end-to-end capture passed');

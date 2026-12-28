import { createHash } from 'node:crypto';
import { writeFileSync, renameSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const assets = ['USDC','USDT','PYUSD','BUIDL','OUSG','USDY'];
export const digest = value => createHash('sha256').update(value).digest('hex');
export function writeAtomic(file, data) {
  const tmp = file + '.' + process.pid;
  writeFileSync(tmp, JSON.stringify(data), {mode:0o600});
  renameSync(tmp,file);
}
export function captureDate(args) {
  const [date] = args;
  const time = Date.parse(date);
  if (args.length !== 1 || !Number.isFinite(time) || new Date(time).toISOString().slice(0,10)!==date ||
      new Date(time).getUTCDay() !== 1 || date < '2026-10-19' || time > Date.now())
    throw Error('Pass one completed UTC Monday cutoff YYYY-MM-DD. Partial asset refreshes are disabled.');
  return date;
}
export function childConfig() {
  if (!process.env.ONDO_STAGE || process.argv.length!==2) throw Error('Use npm run capture -- YYYY-MM-DD');
  const end = captureDate([process.env.ONDO_END]);
  return {dir:process.env.ONDO_STAGE,end};
}
export function checkedLogs(rows, lo, hi, address, topics) {
  const seen = new Map();
  for (const r of rows) {
    const block = Number(r.blockNumber);
    if (!Number.isSafeInteger(block) || block<lo || block>hi || r.removed || !r.blockHash || !r.transactionHash ||
        r.logIndex == null || Number(r.logIndex)<0 || !Number.isSafeInteger(Number(r.logIndex)) || r.address.toLowerCase()!==address.toLowerCase() ||
        !topics.every((t,i)=>t===null || r.topics[i]?.toLowerCase()===t.toLowerCase())) throw Error('Unexpected log in '+lo);
    const key = block+':'+Number(r.logIndex);
    const sig = JSON.stringify([r.transactionHash,r.blockHash,r.topics,r.data]).toLowerCase();
    if (seen.has(key) && seen.get(key).sig!==sig) throw Error('Conflicting duplicate '+key);
    seen.set(key,{sig,row:r});
  }
  return [...seen.values()].map(v=>v.row);
}
export async function checkpoint(dir, id, load) {
  mkdirSync(dir,{recursive:true,mode:0o700});
  const file = join(dir,digest(id)+'.json');
  if (existsSync(file)) {
    const saved = JSON.parse(readFileSync(file,'utf8'));
    if(saved.hash !== digest(JSON.stringify(saved.data))) throw Error('Invalid checkpoint '+file);
    return saved.data;
  }
  const data = await load();
  writeAtomic(file,{data,hash:digest(JSON.stringify(data))});
  return data;
}
export function finish(stage, destination, end) {
  const hashes = {};
  const read = name => {
    const raw = readFileSync(join(stage,name+'.json'));
    hashes[name]=digest(raw);
    const data=JSON.parse(raw);
    if(data.endExclusive!==end || !(Date.parse(data.asOf)>=Date.parse(end))) throw Error('Mismatched cutoff for '+name);
    return data;
  };
  const events=read('issuance'), supply=read('supply-by-chain'), rates=read('rates');
  if (!events.headBlock || !events.headHash || !events.ranges?.length || !events.rows.length ||
      events.rows.some(r=>r.week>=end || !assets.includes(r.asset)) ||
      new Set(events.rows.map(r=>r.asset+r.week)).size!==events.rows.length) throw Error('Invalid issuance');
  validateRanges(events);
  const positive = v => Number.isSafeInteger(v) && v>=0;
  const monday = w => new Date(w).getUTCDay()===1 && new Date(w).toISOString().slice(0,10)===w;
  for (const r of events.rows) {
    if (!monday(r.week) || ![r.mintUsd,r.redeemUsd,r.mintCount,r.redeemCount,r.bridgeMintUsd,r.bridgeRedeemUsd].every(positive) ||
        r.bridgeMintUsd>r.mintUsd || r.bridgeRedeemUsd>r.redeemUsd ||
        (r.asset!=='USDC' && r.bridgeMintUsd+r.bridgeRedeemUsd)) throw Error('Invalid amount or week');
  }
  const keys=new Set();
  for(const r of supply.rows) {
    const key=JSON.stringify([r.asset,r.chain,r.week]);
    if(!assets.slice(0,3).includes(r.asset) || !r.chain || r.week>end || !monday(r.week) ||
        !positive(r.supplyUsd) || keys.has(key)) throw Error('Invalid or duplicate supply observation');
    keys.add(key);
  }
  for(const asset of assets) {
    if (!events.rows.some(r=>r.asset===asset)) throw Error('Missing '+asset);
    for(const side of ['mint','redeem']) {
      const key=asset+':'+side;
      if (!(key in events.audit)) throw Error('Missing '+key);
    }
  }
  for(const asset of assets.slice(0,3)) {
    const dates=new Set(supply.rows.filter(r=>r.asset===asset && r.chain==='Ethereum').map(r=>r.week));
    for(let t=Date.parse(asset==='PYUSD'?'2023-08-14':'2023-01-02');t<=Date.parse(end);t+=604800000)
      if (!dates.has(new Date(t).toISOString().slice(0,10))) throw Error('Missing Monday for '+asset);
  }
  for(const series of [rates.upper,rates.effective]) {
    if (!series.length || series[0].date>'2023-01-01' || series.some((r,i)=>!Number.isFinite(r.value)||r.date>end || !Number.isFinite(Date.parse(r.date)) || (i && Date.parse(r.date)-Date.parse(series[i-1].date)!==86400000)) ||
        Date.parse(series.at(-1).date)<Date.parse(end)-86400000) throw Error('Incomplete rates');
  }
  if (existsSync(destination)) throw Error('Release already exists');
  writeAtomic(join(stage,'manifest.json'),{endExclusive:end,hashes,review:'pending'});
  renameSync(stage,destination);
}

export function validateRanges(events) {
  const groups = new Map();
  for (const r of events.ranges) {
    const id = JSON.stringify([r.address,r.topics]);
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(r);
  }
  // Six contracts with two directions, plus the four legacy OUSG event types.
  if (groups.size!==16) throw Error('Missing event filters');
  for (const ranges of groups.values()) {
    let expected=events.startBlock;
    for (const range of ranges.sort((a,b)=>a.lo-b.lo)) {
      if (range.lo!==expected || range.hi<range.lo || !Number.isSafeInteger(range.count) || range.count<0)
        throw Error('Invalid or missing log window');
      expected=range.hi+1;
    }
    if (expected!==events.headBlock+1) throw Error('Incomplete event tail');
  }
}

// Versioned candidate only. Ethereum receipts stay outside the committed snapshot.
import { toEventSelector } from 'viem';
import { childConfig,checkedLogs,checkpoint,writeAtomic,digest } from './capture-guard.mjs';
import { join } from 'node:path';
const {dir,end} = childConfig();
const ranges=[];
const RPC = 'https://gateway.tenderly.co/public/mainnet';
const START_BLOCK = 16_308_190; // 2023-01-01 00:00 UTC, before the March 2023 USDC depeg

// Circle CCTP token minters (v1, v2). A cross-chain USDC transfer burns on one chain and mints on
// another through these, so it is not new issuance; reported separately as bridgeMintUsd / bridgeRedeemUsd.
const CCTP_MINTERS = new Set(['0xc4922d64a24675e16e1586e3e3aa56c06fabe907', '0xfd78ee919681417d192449715b2594ab58f5d002']);
// Paxos minted 300 trillion PYUSD by mistake on 2025-10-15 and burned it minutes later (blocks 23585095 and
// 23585206). Net zero, nothing circulated; excluded so it does not swamp every other week.
const EXCLUDED_TX = new Set([
  '0xc45dd1a77c05d9ae5b2284eea5393ecce2ac8a7e88e973c6ba3fe7a18bf45634',
  '0xaa532ae7f06cccdbdc226f59b68733ae8594464a98e128365f8170e305c34f4b',
]);
const ZERO_TOPIC = '0x' + '0'.repeat(64);
const TRANSFER = toEventSelector('event Transfer(address indexed from, address indexed to, uint256 value)');
const sel = (s) => toEventSelector(s);

/** side: mint | redeem. topics: indexed filter. amount: 'data0' = first data word. */
const ASSETS = [
  {
    asset: 'USDC', issuer: 'Circle', decimals: 6, address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    series: [
      { side: 'mint', topics: [sel('event Mint(address indexed minter, address indexed to, uint256 amount)')], wallet: 2, word: 0 },
      { side: 'redeem', topics: [sel('event Burn(address indexed burner, uint256 amount)')], wallet: 1, word: 0 },
    ],
  },
  {
    asset: 'USDT', issuer: 'Tether', decimals: 6, address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    series: [
      { side: 'mint', topics: [sel('event Issue(uint256 amount)')], word: 0 },
      { side: 'redeem', topics: [sel('event Redeem(uint256 amount)')], word: 0 },
    ],
  },
  {
    asset: 'PYUSD', issuer: 'PayPal (Paxos)', decimals: 6, address: '0x6c3ea9036406852006290770BEdFcAbA0e23A0e8',
    series: [
      { side: 'mint', topics: [TRANSFER, ZERO_TOPIC], wallet: 2, word: 0 },
      { side: 'redeem', topics: [TRANSFER, null, ZERO_TOPIC], wallet: 1, word: 0 },
    ],
  },
  {
    asset: 'BUIDL', issuer: 'BlackRock (Securitize)', decimals: 6, address: '0x7712c34205737192402172409a8F7ccef8aA2AEc',
    series: [
      { side: 'mint', topics: [sel('event Issue(address indexed recipient, uint256 amount, uint256 maturityTimestamp)')], wallet: 1, word: 0 },
      { side: 'redeem', topics: [sel('event Burn(address indexed burner, uint256 value, string reason)')], wallet: 1, word: 0 },
    ],
  },
  {
    asset: 'OUSG', issuer: 'Ondo', decimals: 18, address: '0x93358db73B6cd4b98D89c8F5f230E81a95c2643a',
    series: [
      { side: 'mint', topics: [sel('event Subscription(address indexed subscriber, bytes32 indexed subscriberId, uint256 rwaAmount, address depositToken, uint256 depositAmount, uint256 depositUSDValue, uint256 fee)')], wallet: 1, word: 3 },
      { side: 'redeem', topics: [sel('event Redemption(address indexed redeemer, bytes32 indexed redeemerId, uint256 rwaAmount, address receivingToken, uint256 receiveTokenAmount, uint256 redemptionUSDValue, uint256 fee)')], wallet: 1, word: 3 },
    ],
  },
  {
    // legacy OUSG InstantManager (Apr 2024 to Apr 2025): USDC amount in/out, 1e6
    asset: 'OUSG', issuer: 'Ondo', decimals: 6, address: '0x2826989983e3a66F0622132D019c2Ae173eb6A43', legacy: true,
    series: [
      { side: 'mint', topics: [sel('event InstantMintOUSG(address indexed sender, uint256 usdcAmountIn, uint256 ousgAmountOut)')], wallet: 1, word: 0 },
      { side: 'mint', topics: [sel('event InstantMintRebasingOUSG(address indexed sender, uint256 usdcAmountIn, uint256 ousgAmountOut, uint256 rousgAmountOut)')], wallet: 1, word: 0 },
      { side: 'redeem', topics: [sel('event InstantRedemptionOUSG(address indexed sender, uint256 ousgAmountIn, uint256 usdcAmountOut)')], wallet: 1, word: 1 },
      { side: 'redeem', topics: [sel('event InstantRedemptionRebasingOUSG(address indexed sender, uint256 rousgAmountIn, uint256 ousgAmountIn, uint256 usdcAmountOut)')], wallet: 1, word: 2 },
    ],
  },
  {
    asset: 'USDY', issuer: 'Ondo', decimals: 18, address: '0xa42613C243b67BF6194Ac327795b926B4b491f15',
    series: [
      { side: 'mint', topics: [sel('event Subscription(address indexed subscriber, bytes32 indexed subscriberId, uint256 rwaAmount, address depositToken, uint256 depositAmount, uint256 depositUSDValue, uint256 fee)')], wallet: 1, word: 3 },
      { side: 'redeem', topics: [sel('event Redemption(address indexed redeemer, bytes32 indexed redeemerId, uint256 rwaAmount, address receivingToken, uint256 receiveTokenAmount, uint256 redemptionUSDValue, uint256 fee)')], wallet: 1, word: 3 },
    ],
  },
];

async function rpc(method, params, tries = 8, url = RPC) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(60_000),
      });
      if (res.status === 429) { await new Promise((r) => setTimeout(r, 8000 * (i + 1))); if (i === tries - 1) throw new Error('429'); continue; }
      const j = await res.json();
      if (j.result != null && !j.error) return j.result;
      throw new Error(JSON.stringify(j).slice(0, 200));
    } catch (e) {
      if (/range too large|exceeds max block|too many results|limit exceeded/i.test(String(e))) throw e;
      if (i === tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
}
const hex = (n) => '0x' + n.toString(16);

// 100k-block windows silently returned 82 of ~63k USDC mints in the densest recent range (found
// 2026-10-24); 10k, 5k and 2k windows agree, so 10k is the largest size known to be complete.
const CHUNK = 1_500;
const LOG_CAP = 20_000; // Tenderly errors above this many results
/** One range; on error (too many results) or a full page, halve it. A wide single call silently
 * returned 22 of ~100k USDC mints, so the range is always walked in CHUNK-sized windows. */
async function getRange(address, topics, from, to, out) {
  let r;
  try {
    r = await rpc('eth_getLogs', [{ address, topics, fromBlock: hex(from), toBlock: hex(to) }], 8);
  } catch (e) {
    if (to === from || !/range too large|exceeds max block|too many results|limit exceeded/i.test(String(e))) throw e;
    r = null;
  }
  if ((r === null || r.length >= LOG_CAP) && to > from) {
    const mid = Math.floor((from + to) / 2);
    await getRange(address, topics, from, mid, out);
    await getRange(address, topics, mid + 1, to, out);
  } else {
    if (!Array.isArray(r) || r.length>=LOG_CAP) throw Error('Incomplete single block');
    out.push(...checkedLogs(r,from,to,address,topics));
  }
}

async function* getLogs(address, topics, from, to) {
  // Keep at most three windows resident. Aggregate in deterministic block order.
  for (let start = from; start <= to; start += 3 * CHUNK) {
    const tasks = [];
    for (let lo = start; lo <= to && lo < start + 3 * CHUNK; lo += CHUNK) {
      const hi = Math.min(lo + CHUNK - 1, to);
      const id = JSON.stringify(['mainnet-v1',headHash,address,topics,lo,hi]);
      tasks.push(checkpoint(join(dir,'..',end+'.private-cache'),id,async()=>{
        const batch=[];
        await getRange(address,topics,lo,hi,batch);
        return batch;
      }).then(rows=>{
        const unique=checkedLogs(rows,lo,hi,address,topics);
        ranges.push({id:digest(id),address,topics,lo,hi,count:unique.length});
        return unique;
      }));
    }
    for (const batch of await Promise.all(tasks)) yield batch;
  }
}

// First block at or after each Monday. Retain the adjacent timestamps as proof.
async function block(n) {
  const b = await rpc('eth_getBlockByNumber',[typeof n==='number'?hex(n):n,false]);
  if (!b.hash || !Number.isSafeInteger(Number(b.timestamp)) || !Number.isSafeInteger(Number(b.number)) ||
      (typeof n==='number' && Number(b.number)!==n)) throw Error('Invalid block response');
  return {n:Number(b.number),time:Number(b.timestamp),hash:b.hash};
}
const final=await block('finalized');
if (final.time<Date.parse(end)/1000) throw Error('Cutoff is not finalized');
const bounds=[];
let previous=await block(START_BLOCK);
for(let t=Date.parse('2023-01-02')/1000;t<=Date.parse(end)/1000;t+=604800) {
  let left=previous, right=final;
  while(right.n-left.n>1) {
    const approx=left.n+Math.floor((t-left.time)/12);
    const mid=await block(Math.min(right.n-1,Math.max(left.n+1,approx)));
    if(mid.time<t) left=mid; else right=mid;
  }
  if (!(left.time<t && t<=right.time)) throw Error('Unverified Monday');
  previous=right;
  bounds.push({week:new Date((t-604800)*1000).toISOString().slice(0,10),left,right});
}
const {n:head,hash:headHash}=bounds.at(-1).left;
function bucket(n) {
  let lo=0,hi=bounds.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(bounds[mid].left.n<n) lo=mid+1;else hi=mid;}
  return bounds[lo].week;
}
const weeks = new Map(); // `${week}|${asset}` -> row
const audit = {};
const counterparties = { mint: {}, redeem: {} };

for (const a of ASSETS) {
  for (const s of a.series) {
    const label = a.asset + (a.legacy ? '-legacy' : '') + ':' + s.side;
    audit[label] ??= 0;
    for await (const mine of getLogs(a.address, s.topics, START_BLOCK, head)) {
      audit[label] += mine.length;
      for (const l of mine) {
      if (EXCLUDED_TX.has(l.transactionHash)) continue;
      const data = l.data.slice(2);
      if (data.length < (s.word+1)*64 || data.length%64) throw Error('Truncated log data');
      const word = BigInt('0x' + data.slice(s.word * 64, s.word * 64 + 64));
      const usd = Number(word) / 10 ** a.decimals;
      const week = bucket(Number(l.blockNumber));
      const wallet = s.wallet ? '0x' + l.topics[s.wallet].slice(26) : null;
      const key = `${week}|${a.asset}`;
      let r = weeks.get(key);
      if (!r) weeks.set(key, (r = { week, asset: a.asset, issuer: a.issuer, mintUsd: 0, redeemUsd: 0, bridgeMintUsd: 0, bridgeRedeemUsd: 0, mintCount: 0, redeemCount: 0, _w: new Set() }));
      const bridged = a.asset === 'USDC' && CCTP_MINTERS.has('0x' + l.topics[1].slice(26).toLowerCase());
      if (a.asset === 'USDC') counterparties[s.side][bridged ? 'cctp' : 'other'] = (counterparties[s.side][bridged ? 'cctp' : 'other'] ?? 0) + usd;
      if (s.side === 'mint') { r.mintUsd += usd; r.mintCount++; if (bridged) r.bridgeMintUsd += usd; } else { r.redeemUsd += usd; r.redeemCount++; if (bridged) r.bridgeRedeemUsd += usd; }
      if (wallet) r._w.add(wallet);
      }
    }
  }
}

const fresh = [...weeks.values()]
  .map(({ _w, ...r }) => ({ ...r, mintUsd: Math.round(r.mintUsd), redeemUsd: Math.round(r.redeemUsd), bridgeMintUsd: Math.round(r.bridgeMintUsd), bridgeRedeemUsd: Math.round(r.bridgeRedeemUsd), wallets: _w.size }));
const rows = fresh.sort((x,y)=>x.week.localeCompare(y.week)||x.asset.localeCompare(y.asset));
ranges.sort((a,b)=>a.id.localeCompare(b.id));
writeAtomic(join(dir,'issuance.json'),{asOf:new Date().toISOString(),endExclusive:end,startBlock:START_BLOCK,
  headBlock:head,headHash,bounds,ranges,audit,usdcCounterparties:counterparties,rows});
console.log('rows', rows.length, 'head', head);

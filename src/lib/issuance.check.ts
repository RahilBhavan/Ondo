/**
 * Self-check for the flows tracker. Run: npx tsx src/lib/issuance.check.ts
 * Reconciles the log-derived flows with independent sources and pins the claims the summary makes.
 */
import assert from 'node:assert/strict';
import issuance from '../data/issuance.json';
import blocks from '../../public/research/source/blocks.json';
import rates from '../data/rates.json';
import { readFileSync } from 'node:fs';
import supply from '../data/supply-by-chain.json';
import { episodeResults, episodes, grossIssuerVolume, issuanceSummary, supplyTotalAt, totals, zDuring } from './issuance';

const B = 1e9;
const t = new Map(totals().map((x) => [x.asset.id, x]));

// 1. Ondo agrees with the existing pipeline's documented totals (CONTRACT_RESEARCH, 2026-09-23); later weeks only add.
assert.ok(t.get('OUSG')!.mint >= 1334e6 && t.get('OUSG')!.mint < 1450e6, `OUSG mints ${t.get('OUSG')!.mint}`);
assert.ok(t.get('USDY')!.mint >= 174e6 && t.get('USDY')!.mint < 260e6, `USDY mints ${t.get('USDY')!.mint}`);

// 2. The 300 trillion PYUSD mistake is excluded, PYUSD volume is the size of its supply history.
assert.ok(t.get('PYUSD')!.mint < 100 * B, 'PYUSD outlier leaked in');

// 3. Pin the release as a unit. A partial refresh must not inherit the historical memo.
for (const file of ['issuance', 'rates', 'supply-by-chain']) {
  assert.ok(readFileSync(`src/data/${file}.json`).equals(readFileSync(`public/research/source/${file}.json`)), file);
}
assert.equal(issuance.asOf.slice(0,10), '2026-10-25');
assert.equal(rates.asOf.slice(0,10), '2026-10-24');
assert.equal(supply.asOf.slice(0,10), '2026-10-24');
assert.equal(issuanceSummary().lastWeek,'2026-10-12');
assert.equal(grossIssuerVolume(), 1016849520286);
assert.equal(issuanceSummary().cctpBridgedUsd,192139495303);
const rows = issuance.rows;
// Contract balances include bridges. Allow at most $1 rounding per weekly mint/burn pair.
const end = blocks['2026-10-19'];
for (const a of ['USDC','PYUSD'] as const) {
  const start = a === 'USDC' ? '2023-01-02' : '2023-08-14';
  const opening = a === 'USDC' ? blocks['2023-01-02'].estimatedSupply.USDC : blocks['2023-08-14'].estimatedSupply.PYUSD;
  const selected = rows.filter(r => r.asset === a && r.week >= start && r.week < '2026-10-19');
  const logs = selected.reduce((s,r) => s+r.mintUsd-r.redeemUsd,0);
  const error = logs - (end.estimatedSupply[a]-opening)/1e6;
  assert.ok(selected.length && Math.abs(error) <= selected.length, a);
  const balance = (week:string) => supply.rows.find(r => r.asset===a && r.chain==='Ethereum' && r.week===week)!.supplyUsd;
  const exactOpen = a === 'USDC' ? blocks['2023-01-02'].exactSupply.USDC : blocks['2023-08-14'].exactSupply.PYUSD;
  const gap = (end.exactSupply[a]-exactOpen)/1e6 - (balance('2026-10-19')-balance(start));
  assert.equal(Math.round(gap), a==='USDC' ? -514837401 : 21285172);
  console.log(a, 'logs minus contract USD',error.toFixed(2),'unexplained contract minus circulating USD',gap.toFixed(2));
}
// Frozen Issue / Redeem events, contract supply and circulating estimates have distinct definitions.
const usdtRows = rows.filter(r=>r.asset==='USDT' && r.week>='2023-01-02' && r.week<'2026-10-19');
const usdtLog = usdtRows.reduce((sum,r)=>sum+r.mintUsd-r.redeemUsd,0);
assert.equal(usdtRows.at(-1)?.week,'2026-08-17');
assert.equal(usdtLog,56_700_000_000);
const eth = (week:string)=>supply.rows.find(r=>r.asset==='USDT' && r.chain==='Ethereum' && r.week===week)!.supplyUsd;
const circulating = eth('2026-10-19')-eth('2023-01-02');
assert.equal(circulating,45_260_816_611);
const release = JSON.parse(readFileSync('public/research/release.json','utf8'));
assert.equal(Number(release.usdt.issueLessRedeemUsd),usdtLog);
assert.equal(Number(release.usdt.circulatingChangeUsd),circulating);
assert.equal(Math.round(Number(release.usdt.contractChangeUsd)),56_005_266_534);
assert.equal(Math.round(Number(release.usdt.contractLessCirculatingUsd)),10_744_449_923);
assert.equal(release.net,totals().reduce((sum,r)=>sum+r.net,0));
assert.equal(release.netExUsdt,release.net-usdtLog);
assert.equal(release.adjustedUsdc,t.get('USDC')!.net);
assert.equal(release.rawUsdc,6_740_344_262);
assert.deepEqual(release.julyMillions,[524,389,961]);

// 4. Global supply total matches DefiLlama's headline (USDC about $72.6B on 2026-10-17).
assert.ok(supplyTotalAt('USDC', '2026-10-12') > 70 * B && supplyTotalAt('USDC', '2026-10-12') < 76 * B);

// 5. Headline is above $0.9T and below $1.1T.
assert.ok(grossIssuerVolume() > 0.9e12 && grossIssuerVolume() < 1.1e12, `gross ${grossIssuerVolume()}`);

// 5b. The CCTP caveat: counting CCTP transfers would push the same data to about $1.2T.
const withCctp = issuanceSummary().grossWithCctpUsd;
assert.ok(withCctp > 1.15e12 && withCctp < 1.25e12, `with CCTP ${withCctp}`);
assert.ok(Math.abs(withCctp - grossIssuerVolume() - issuanceSummary().cctpBridgedUsd) < 1);

// 6. Claims in app/summary/page.tsx.
assert.equal(episodes().length, 2);
const r = episodeResults();
const z = (a: Parameters<typeof zDuring>[1], e: number) => zDuring(r, a, e)!;
assert.ok(z('USDC', 0) > 0.3 && z('USDT', 0) > 0.3, 'stablecoins above norm in 2024');
assert.ok(z('BUIDL', 0) < 0 && z('OUSG', 0) < 0, 'funds below norm in 2024');
assert.ok(z('BUIDL', 1) < z('BUIDL', 0), 'BUIDL weaker in 2025');
assert.ok(z('USDT', 1) > 0.2, 'USDT above norm in 2025');
assert.ok(Math.abs(z('USDC', 1)) < 0.2, 'USDC about average in 2025');
assert.ok(z('OUSG', 1) > z('OUSG', 0), 'OUSG recovered in 2025');
assert.equal(r.find((x) => x.asset === 'BUIDL' && x.episode.firstCut === episodes()[1].firstCut)!.percentile, 0, 'BUIDL 2025 is its lowest window');

console.log('issuance.check: ok');

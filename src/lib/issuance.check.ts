/**
 * Self-check for the flows tracker. Run: npx --yes tsx src/lib/issuance.check.ts
 * Reconciles the log-derived flows with independent sources and pins the claims the summary makes.
 */
import assert from 'node:assert/strict';
import issuance from '../data/issuance.json';
import supply from '../data/supply-by-chain.json';
import { regressions } from './regression';
import { episodeResults, episodes, grossIssuerVolume, supplyTotalAt, totals, tronUsdt, zDuring } from './issuance';

const B = 1e9;
const t = new Map(totals().map((x) => [x.asset.id, x]));

// 1. Ondo agrees with the existing pipeline's documented totals (CONTRACT_RESEARCH, 2026-09-23); later weeks only add.
assert.ok(t.get('OUSG')!.mint >= 1334e6 && t.get('OUSG')!.mint < 1450e6, `OUSG mints ${t.get('OUSG')!.mint}`);
assert.ok(t.get('USDY')!.mint >= 174e6 && t.get('USDY')!.mint < 260e6, `USDY mints ${t.get('USDY')!.mint}`);

// 2. The 300 trillion PYUSD mistake is excluded, PYUSD volume is the size of its supply history.
assert.ok(t.get('PYUSD')!.mint < 100 * B, 'PYUSD outlier leaked in');

// 3. Ethereum mints less burns (CCTP included) tracks DefiLlama's Ethereum supply change, within 25% for USDC and PYUSD.
const rows = issuance.rows as Array<{ asset: string; mintUsd: number; redeemUsd: number }>;
const eth = (asset: 'USDC' | 'USDT' | 'PYUSD') => {
  const w = supply.rows.filter((r) => r.asset === asset && r.chain === 'Ethereum');
  const first = w.find((r) => r.supplyUsd > 0)!;
  return w[w.length - 1].supplyUsd - first.supplyUsd;
};
for (const a of ['USDC', 'PYUSD'] as const) {
  const logNet = rows.filter((r) => r.asset === a).reduce((s, r) => s + r.mintUsd - r.redeemUsd, 0);
  const diff = Math.abs(logNet - eth(a)) / Math.abs(eth(a));
  console.log(a, 'log net', (logNet / B).toFixed(2), 'DefiLlama Ethereum change', (eth(a) / B).toFixed(2), `diff ${(diff * 100).toFixed(0)}%`);
  assert.ok(diff < 0.25, `${a} logs and supply disagree by ${diff}`);
}
// USDT: Tether destroys and re-issues outside the Issue/Redeem path (e.g. blacklisted funds), so only the sign and order of magnitude.
const usdtLog = rows.filter((r) => r.asset === 'USDT').reduce((s, r) => s + r.mintUsd - r.redeemUsd, 0);
assert.ok(usdtLog > 0.5 * eth('USDT') && usdtLog < 1.5 * eth('USDT'), 'USDT logs and supply disagree');

// 4. Global supply total matches DefiLlama's headline (USDC about $72.6B on 2026-10-17).
assert.ok(supplyTotalAt('USDC', '2026-10-12') > 70 * B && supplyTotalAt('USDC', '2026-10-12') < 76 * B);

// 5. Headline is above $0.9T and below $1.1T.
assert.ok(grossIssuerVolume() > 0.9e12 && grossIssuerVolume() < 1.1e12, `gross ${grossIssuerVolume()}`);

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

// 7. Tightening windows (docs/textbook ch. 6): 2023 hikes have no baseline and the last hike's window is partial.
assert.equal(episodes('easing').length, 2, 'easing episodes unchanged by the tightening code');
const hikes = episodes('tightening');
assert.equal(hikes[0].firstCut, '2023-02-02');
assert.equal(hikes[hikes.length - 1].firstCut, '2026-09-17');
const tr = episodeResults('tightening');
assert.ok(tr.filter((x) => x.episode.firstCut === '2026-09-17' && x.duringZ !== null).every((x) => x.partial && x.weeks! >= 1 && x.weeks! < 5), 'latest hike window is partial');
assert.ok(tr.filter((x) => x.episode.firstCut === '2023-02-02').every((x) => x.preZ === null), '2023 hikes have no 12-week baseline');

// 8. Weekly regression: one row per asset with enough weeks; coefficients finite; yields fall with more USDC and USDT issuance.
const reg = regressions();
assert.ok(reg.length >= 5 && reg.every((x) => x.n >= 30 && x.b.every(Number.isFinite) && x.t.every(Number.isFinite)));
for (const a of ['USDC', 'USDT']) {
  const x = reg.find((q) => q.asset === a)!;
  assert.ok(x.b[1] + x.b[2] < 0, `${a}: yield changes and issuance move in opposite directions`);
}

// 9. Tron USDT logs reconcile with DefiLlama's Tron supply change (about 6% apart on 2026-10-18).
const tronSupply = supply.rows.filter((r) => r.asset === 'USDT' && r.chain === 'Tron');
const tf = tronSupply.find((r) => r.supplyUsd > 0)!;
const tChange = tronSupply[tronSupply.length - 1].supplyUsd - tf.supplyUsd;
const tl = tronUsdt();
console.log('USDT Tron log net', (tl.net / B).toFixed(1), 'DefiLlama Tron change', (tChange / B).toFixed(1));
assert.ok(Math.abs(tl.net - tChange) / tChange < 0.2, 'Tron USDT logs and supply disagree');

console.log('issuance.check: ok');

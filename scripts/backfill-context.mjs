// Run through capture.mjs only. Both feeds must reach the frozen cutoff.
import { childConfig, writeAtomic } from './capture-guard.mjs';
import { join } from 'node:path';
const {dir,end}=childConfig();

const START = Date.parse('2022-12-26T00:00:00Z') / 1000; // Monday before 2023-01-01
const COINS = { USDT: 1, USDC: 2, PYUSD: 120 };

const monday = (sec) => {
  const d = new Date(sec * 1000);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
};

const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};

const supply = [];
for (const [asset, id] of Object.entries(COINS)) {
  const d = await (await get(`https://stablecoins.llama.fi/stablecoin/${id}`)).json();
  for (const [chain, v] of Object.entries(d.chainBalances)) {
    // A second observation on the same Monday requires review.
    const byWeek = new Map();
    for (const t of v.tokens) {
      if (t.date < START || monday(t.date)>end) continue;
      const day = new Date(t.date * 1000);
      if (day.getUTCDay() !== 1) continue; // Mondays only
      const w=monday(t.date);
      const value=t.circulating?.peggedUSD;
      if (byWeek.has(w) || (value!=null && (!Number.isFinite(value) || value<0)))
        throw Error('Invalid or duplicate Monday '+asset+' '+chain+' '+w);
      byWeek.set(w,value);
    }
    for (const [week, usd] of byWeek) if (usd != null) supply.push({ asset, chain, week, supplyUsd: Math.round(usd) });
  }
  console.log(asset, 'chains', Object.keys(d.chainBalances).length);
}
supply.sort((a, b) => a.week.localeCompare(b.week) || a.asset.localeCompare(b.asset) || a.chain.localeCompare(b.chain));
const supplyAsOf = new Date().toISOString();

const fred = async (id) => {
  const text = await (await get(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=2022-12-01`)).text();
  return text.trim().split('\n').slice(1).map((l) => l.split(',')).filter(([, v]) => v && v !== '.').map(([date, v]) => ({ date, value: Number(v) })).filter(r=>r.date<=end);
};
const [upper, dff] = await Promise.all([fred('DFEDTARU'), fred('DFF')]);
// Target-change dates: days where the upper bound differs from the previous day.
const changes = [];
for (let i = 1; i < upper.length; i++) if (upper[i].value !== upper[i - 1].value) changes.push({ date: upper[i].date, from: upper[i - 1].value, to: upper[i].value });
writeAtomic(join(dir,'supply-by-chain.json'),{asOf:supplyAsOf,endExclusive:end,source:'DefiLlama Monday observations',rows:supply});
writeAtomic(join(dir,'rates.json'),{asOf:new Date().toISOString(),endExclusive:end,source:'FRED DFEDTARU / DFF',changes,upper,effective:dff});
console.log('supply rows', supply.length, 'rate changes', changes);

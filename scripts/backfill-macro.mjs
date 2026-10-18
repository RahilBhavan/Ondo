/**
 * Macro controls for the weekly regression. Writes src/data/macro.json.
 *  - FRED (keyless CSV): 3-month Treasury bill secondary-market rate (DTB3), daily, percent.
 *  - DefiLlama coins API (keyless): Bitcoin daily price, as a crypto-market control.
 * Both are sampled at each Monday 00:00 UTC (last observation on or before it). Run: node scripts/backfill-macro.mjs
 */
import { writeFileSync } from 'node:fs';

const get = async (url) => {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url);
    if (r.ok) return r;
    await new Promise((res) => setTimeout(res, 2000 * (i + 1)));
  }
  throw new Error(`fetch failed: ${url}`);
};

const csv = await (await get('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DTB3&cosd=2022-12-01')).text();
const tbill = csv.trim().split('\n').slice(1).map((l) => l.split(',')).filter(([, v]) => v && v !== '.').map(([d, v]) => ({ date: d, value: Number(v) }));

const btc = [];
for (let from = Date.UTC(2022, 11, 1) / 1000; from < Date.now() / 1000; from += 300 * 86400) {
  const j = await (await get(`https://coins.llama.fi/chart/coingecko:bitcoin?start=${from}&span=300&period=1d`)).json();
  for (const p of j.coins['coingecko:bitcoin'].prices) if (!btc.length || p.timestamp > btc[btc.length - 1].ts) btc.push({ ts: p.timestamp, price: p.price });
}

const lastOnOrBefore = (arr, key, t) => {
  let out = null;
  for (const x of arr) { if (key(x) <= t) out = x; else break; }
  return out;
};
const rows = [];
for (let t = Date.UTC(2022, 11, 5); t <= Date.now(); t += 7 * 86400_000) {
  const date = new Date(t).toISOString().slice(0, 10);
  const y = lastOnOrBefore(tbill, (x) => Date.parse(x.date), t);
  const b = lastOnOrBefore(btc, (x) => x.ts * 1000, t + 43_200_000);
  if (y && b) rows.push({ week: date, tbill3m: y.value, btcUsd: b.price });
}
writeFileSync(new URL('../src/data/macro.json', import.meta.url), JSON.stringify({ asOf: new Date().toISOString(), source: 'FRED DTB3; DefiLlama coins (Bitcoin)', rows }));
console.log('macro rows', rows.length, rows[0], rows[rows.length - 1]);

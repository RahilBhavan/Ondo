/**
 * USDT on Tron: Tether's Issue and Redeem events since 2023-01-01, summed by Monday-UTC week.
 * Writes src/data/tron-usdt.json. TronGrid's public events API, no key. Run: node scripts/backfill-tron.mjs
 * Same definition as the Ethereum series: Issue is supply created, Redeem is supply destroyed, 6 decimals.
 * Tether issues in large batches to its own treasury wallet, so the counts are small and the amounts lumpy.
 */
import { writeFileSync } from 'node:fs';

const CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const FROM = Date.UTC(2023, 0, 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const get = async (url) => {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    await sleep(2000 * (i + 1));
  }
  throw new Error(`fetch failed: ${url}`);
};

const monday = (ms) => {
  const d = new Date(ms);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
};

const weeks = new Map();
const counts = { Issue: 0, Redeem: 0 };
for (const name of ['Issue', 'Redeem']) {
  let fingerprint = '';
  for (;;) {
    const url = `https://api.trongrid.io/v1/contracts/${CONTRACT}/events?event_name=${name}&only_confirmed=true&limit=200&order_by=block_timestamp,asc&min_block_timestamp=${FROM}${fingerprint ? `&fingerprint=${fingerprint}` : ''}`;
    const j = await get(url);
    for (const e of j.data ?? []) {
      const w = monday(e.block_timestamp);
      const row = weeks.get(w) ?? { week: w, mintUsd: 0, redeemUsd: 0, mints: 0, redemptions: 0 };
      const usd = Number(BigInt(e.result.amount ?? e.result['0'])) / 1e6;
      if (name === 'Issue') { row.mintUsd += usd; row.mints++; } else { row.redeemUsd += usd; row.redemptions++; }
      weeks.set(w, row);
      counts[name]++;
    }
    fingerprint = j.meta?.fingerprint ?? '';
    if (!fingerprint || !(j.data?.length)) break;
    await sleep(400);
  }
  console.log(name, counts[name]);
}
const rows = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week));
writeFileSync(new URL('../src/data/tron-usdt.json', import.meta.url), JSON.stringify({ asOf: new Date().toISOString(), source: `TronGrid events, ${CONTRACT} (USDT, Tron)`, rows }));
console.log('weeks', rows.length, rows[0]?.week, rows[rows.length - 1]?.week);

/** Self-check for the weekly flow series math. Run: npx tsx src/lib/weeklyFlows.check.ts */
import assert from 'node:assert/strict';
import { LAST_GOOD, asCached } from './lastGood';
import { fourWeekStats, growth12w, isCompleteWeek, mondayOf, weeklySeries } from './flowStats';
import { closedWeeks, joinFlows } from './weeklyFlows';
import type { WeeklyFlow } from './types';

const row: WeeklyFlow = {
  week: '2026-03-30',
  token: 'OUSG',
  mintVolumeUsd: 12500000.5,
  redeemVolumeUsd: 20000000,
  netFlowUsd: -7499999.5,
  mintCount: 9,
  redeemCount: 4,
  uniqueMinters: 6,
  uniqueRedeemers: 3,
  uniqueWallets: 8,
  dataSource: 'live',
  asOf: '2026-04-09T00:00:00.000Z',
  source: 'https://eth.blockscout.com/address/0x93358db73B6cd4b98D89c8F5f230E81a95c2643a?tab=logs',
};

// Last good series: a real read, Monday weeks, both tokens, consistent sums, relabeled cached with its own date.
const stored = LAST_GOOD.weeklyFlows;
assert.ok(stored.length > 100, 'stored flows missing');
for (const f of stored) {
  assert.equal(new Date(`${f.week}T00:00:00Z`).getUTCDay(), 1, `${f.week} is not a Monday`);
  assert.ok(Math.abs(f.netFlowUsd - (f.mintVolumeUsd - f.redeemVolumeUsd)) < 1, `${f.week} net`);
  assert.ok(f.uniqueWallets <= f.uniqueMinters + f.uniqueRedeemers);
  assert.ok(f.source.startsWith('https://etherscan.io/address/'), 'stored flows must cite the contract, not an illustration');
}
assert.deepEqual([...new Set(stored.map((f) => f.token))].sort(), ['OUSG', 'USDY']);
const cachedFlows = asCached(stored);
assert.ok(cachedFlows.every((f, i) => f.dataSource === 'cached' && f.asOf === stored[i].asOf));

// Stored closed weeks + live weeks. The stored partial week is dropped and read again.
const kept = closedWeeks([
  { ...row, week: '2026-03-30', asOf: '2026-04-09T00:00:00Z' },
  { ...row, week: '2026-04-06', asOf: '2026-04-09T00:00:00Z' },
]);
assert.deepEqual([kept?.rows.map((r) => r.week), kept?.nextMonday], [['2026-03-30'], '2026-04-06']);
assert.equal(closedWeeks([]), null);
const joined = joinFlows(
  kept!.rows,
  [{ token: 'USDY', kind: 'mint', wallet: '0x1', usd: 5, week: '2026-04-06' }],
  '2026-04-15T00:00:00Z'
);
assert.deepEqual(
  joined.map((r) => [r.week, r.token, r.dataSource, r.asOf.slice(0, 10), r.mintCount]),
  [
    ['2026-03-30', 'OUSG', 'cached', '2026-04-09', 9],
    ['2026-04-06', 'USDY', 'live', '2026-04-15', 1],
    ['2026-04-13', 'OUSG', 'live', '2026-04-15', 0],
    ['2026-04-13', 'USDY', 'live', '2026-04-15', 0],
  ]
);
// A read that ended before the stored weeks did (cached head) adds nothing over them.
assert.deepEqual(
  joinFlows([row, { ...row, token: 'USDY' }], [], '2026-04-05T23:45:00Z').map((r) => [r.week, r.token, r.mintCount]),
  [['2026-03-30', 'OUSG', 9], ['2026-03-30', 'USDY', 9]]
);
// The quiet token's gap week is filled with zero, not cut off at its last event.
assert.deepEqual(weeklySeries(joined, 'OUSG').map((r) => [r.week, r.mintCount]), [['2026-03-30', 9], ['2026-04-06', 0], ['2026-04-13', 0]]);

// Week math (UTC Mondays).
assert.equal(mondayOf('2026-04-09'), '2026-04-06');
assert.equal(mondayOf('2026-04-06'), '2026-04-06');
assert.equal(mondayOf('2026-04-05T23:59:00Z'), '2026-03-30');
assert.equal(isCompleteWeek('2026-03-30', '2026-04-09'), true);
assert.equal(isCompleteWeek('2026-04-06', '2026-04-09'), false);

// Gap filling: missing weeks become zero rows, through the asOf week.
const sparse = [
  { ...row, week: '2026-03-02', asOf: '2026-03-25T10:00:00Z' },
  { ...row, week: '2026-03-16', asOf: '2026-03-25T10:00:00Z' },
];
const filled = weeklySeries(sparse, 'OUSG');
assert.deepEqual(filled.map((r) => r.week), ['2026-03-02', '2026-03-09', '2026-03-16', '2026-03-23']);
assert.equal(filled[1].mintVolumeUsd, 0);
assert.equal(filled[1].uniqueWallets, 0);
assert.equal(weeklySeries(sparse, 'USDY').length, 0);

// Growth: 24 complete weeks, prior 12 at 1.0M total, last 12 at 1.5M total, plus a partial week ignored.
const flat = Array.from({ length: 25 }, (_, i) => {
  const week = new Date(Date.UTC(2025, 0, 6 + i * 7)).toISOString().slice(0, 10);
  const v = i === 24 ? 99e6 : i >= 12 ? 1_000_000 : 1_000_000 / 1.5;
  return { ...row, week, mintVolumeUsd: v / 2, redeemVolumeUsd: v / 2, asOf: `${week}T12:00:00Z` };
});
const g = growth12w(flat, flat[24].asOf);
assert.ok(g !== null && Math.abs(g - 0.5) < 1e-9, `growth ${g}`);
assert.equal(growth12w(flat.slice(1), flat[24].asOf), null);

// Stale fetch: asOf is when the data was read, not the wall clock. Weeks after it are
// neither zero-filled nor complete, so the headline week keeps its real volume.
const stale = ['2026-08-10', '2026-08-17', '2026-08-24'].map((week) => ({
  ...row,
  week,
  token: 'USDY' as const,
  mintVolumeUsd: 5_000_000,
  asOf: '2026-08-27T00:00:00Z',
}));
const staleSeries = weeklySeries(stale, 'USDY');
assert.deepEqual(staleSeries.map((r) => r.week), ['2026-08-10', '2026-08-17', '2026-08-24']);
const staleLast = [...staleSeries].reverse().find((r) => isCompleteWeek(r.week, r.asOf));
assert.equal(staleLast?.week, '2026-08-17');
assert.ok(staleLast && staleLast.mintVolumeUsd > 0);

// 4-week stats: 9 complete OUSG weeks + 1 partial, USDY with a gap week. Window = last 4 complete.
const fwAsOf = '2026-03-11T00:00:00Z'; // week of 2026-03-09 is partial
const fw = [
  ...Array.from({ length: 10 }, (_, i) => {
    const week = new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString().slice(0, 10);
    const v = i === 9 ? 99e6 : i >= 5 ? 200 : 100; // weeks 1-4 prior (100), 5-8 recent (200)
    return { ...row, week, mintVolumeUsd: v, redeemVolumeUsd: 0, netFlowUsd: v, mintCount: 1, redeemCount: 1, asOf: fwAsOf };
  }),
  { ...row, token: 'USDY' as const, week: '2026-01-12', mintVolumeUsd: 0, redeemVolumeUsd: 0, netFlowUsd: 0, mintCount: 0, redeemCount: 0, asOf: fwAsOf },
  { ...row, token: 'USDY' as const, week: '2026-02-09', mintVolumeUsd: 0, redeemVolumeUsd: 50, netFlowUsd: -50, mintCount: 0, redeemCount: 2, asOf: fwAsOf },
  { ...row, token: 'USDY' as const, week: '2026-02-23', mintVolumeUsd: 30, redeemVolumeUsd: 0, netFlowUsd: 30, mintCount: 1, redeemCount: 0, asOf: fwAsOf },
];
const s4 = fourWeekStats(fw);
assert.equal(s4.volumeUsd, 4 * 200 + 50 + 30);
assert.equal(s4.netFlowUsd, 4 * 200 - 50 + 30);
assert.equal(s4.eventCount, 4 * 2 + 2 + 1);
assert.equal(s4.avgEventSizeUsd, 880 / 11);
assert.equal(s4.priorVolumeUsd, 4 * 100);
assert.ok(s4.volumeTrend !== null && Math.abs(s4.volumeTrend - (880 / 400 - 1)) < 1e-9);
const empty = fourWeekStats([]);
assert.equal(empty.avgEventSizeUsd, null);
assert.equal(empty.volumeUsd, null);
assert.equal(empty.eventCount, null);
assert.equal(empty.netFlowUsd, null);
assert.equal(empty.volumeTrend, null);

console.log(`weeklyFlows check ok (${stored.length} stored rows)`);

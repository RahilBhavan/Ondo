import { createHash } from 'node:crypto';
import { getChainTVL, coverage } from './chainSupply';
import { getBenchmark, withOnchainOndo } from './benchmark';
import { getTopHolders } from './topHolders';
import { getWeeklyFlows } from './weeklyFlows';
import { fourWeekStats } from './flowStats';
import { combinedSource } from './dataSource';
import type { DataSource, Sourced } from './types';

export function observation(rows: Sourced[], at: number) {
  const dates = rows.map(r => r.asOf).sort();
  return { oldest: dates[0] ?? null, latest: dates.at(-1) ?? null,
    oldestAgeSecondsAtRender: dates.length ? Math.floor((at - Date.parse(dates[0])) / 1000) : null,
    cachedRows: rows.filter(r => r.dataSource === 'cached').length, rows: rows.length };
}

export async function operations() {
  const [flows, chainBreakdown, holders, benchmark] = await Promise.all([
    getWeeklyFlows(), getChainTVL(), getTopHolders(), getBenchmark(),
  ]);
  const now = Date.now();
  const supply = coverage(chainBreakdown);
  const totalTvlDataSource: DataSource = supply.complete ? combinedSource(chainBreakdown) :
    chainBreakdown.length ? 'partial' : 'unavailable';
  const stats = fourWeekStats(flows.rows);
  const recent = flows.rows.filter(r => stats.from && stats.throughWeek && r.week >= stats.from && r.week <= stats.throughWeek);
  const metrics = {
    totalTvlUsd: supply.total, totalTvlDataSource, chainBreakdown, supply,
    topHolders: holders.rows, weeklyFlows: flows.rows, stats,
    flowStatus: stats.from ? combinedSource(recent) : 'unavailable' as const,
    finalizedBlock: flows.block ?? null, observedThrough: flows.rows.map(r => r.asOf).sort().at(-1) ?? null,
    competitorBenchmark: withOnchainOndo(benchmark.rows, chainBreakdown),
  };
  return { ...metrics,
    snapshotId: createHash('sha256').update(JSON.stringify(metrics)).digest('hex').slice(0,16),
    renderedAt: new Date(now).toISOString(),
    freshness: { chains: observation(chainBreakdown, now), flows: observation(recent, now),
      holders: observation(holders.rows, now), benchmarks: observation(metrics.competitorBenchmark, now) },
  };
}

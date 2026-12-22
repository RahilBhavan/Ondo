/**
 * Aggregated metrics endpoint.
 * GET /api/metrics — the same data the home page renders, from the same getters:
 *
 * - weeklyFlows: InstantManager event logs from a public node, closed weeks from the stored series (src/lib/flowEvents.ts)
 * - chainBreakdown + totalTvlUsd: on-chain supply × OndoOracle price (src/lib/chainSupply.ts)
 * - topHolders: Blockscout, Ethereum only (src/lib/topHolders.ts)
 * - competitorBenchmark: DefiLlama, Ondo row on-chain when every chain row is live (src/lib/benchmark.ts)
 * - issuance: USDC, USDT, PYUSD, BUIDL, OUSG, USDY totals and easing-episode results (src/lib/issuance.ts)
 *
 * Every row carries its own dataSource / asOf / source; a failed source falls back to its
 * last good rows (real earlier reads, labeled `cached` with their original asOf).
 */

import { NextResponse } from 'next/server';
import { getBenchmark, withOnchainOndo } from '@/lib/benchmark';
import { getChainTVL } from '@/lib/chainSupply';
import { combinedSource } from '@/lib/dataSource';
import { issuanceSummary } from '@/lib/issuance';
import { getTopHolders } from '@/lib/topHolders';
import { getWeeklyFlows } from '@/lib/weeklyFlows';

const CACHE_MAX_AGE = 3600; // 1 hour
export const revalidate = 3600;

export async function GET() {
  const [weeklyFlows, chainBreakdown, topHolders, benchmark] = await Promise.all([
    getWeeklyFlows(),
    getChainTVL(),
    getTopHolders(),
    getBenchmark(),
  ]);

  const data = {
    totalTvlUsd: chainBreakdown.reduce((sum, r) => sum + r.tvlUsd, 0),
    totalTvlDataSource: combinedSource(chainBreakdown),
    chainBreakdown,
    topHolders: topHolders.rows,
    weeklyFlows: weeklyFlows.rows,
    competitorBenchmark: withOnchainOndo(benchmark.rows, chainBreakdown),
    // Dated snapshot (scripts/backfill-*.mjs, ADR-009): asOf says when the logs were read.
    issuance: issuanceSummary(),
  };

  return NextResponse.json(data, {
    headers: {
      'Cache-Control': `public, s-maxage=${CACHE_MAX_AGE}, stale-while-revalidate=${CACHE_MAX_AGE * 2}`,
    },
  });
}

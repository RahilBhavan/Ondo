import Link from 'next/link';
import { formatUsdCompact, formatNumberCompact, formatPercent } from '@/lib/format';
import { formatWeek, weeklySeries } from '@/lib/flowStats';
import { operations } from '@/lib/operations';
import { combinedSource } from '@/lib/dataSource';
import { MetricCard } from '@/components/ui/MetricCard';
import { TopHoldersChart } from '@/components/dashboard/TopHoldersChart';
import { FlowCharts } from '@/components/flows/FlowCharts';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { LiquidityHeatmap } from '@/components/dashboard/LiquidityHeatmap';
import { CompetitiveBenchmark } from '@/components/dashboard/CompetitiveBenchmark';
import { ChainBreakdown } from '@/components/dashboard/ChainBreakdown';
import { MethodologyDrawer } from '@/components/dashboard/MethodologyDrawer';
import { PageShell } from '@/components/ui/PageShell';
export const dynamic = 'force-dynamic';

const NAV_LINKS = [
  { label: 'Instant flows', href: '/flows' },
  { label: 'Stablecoin flows', href: '/issuance' },
  { label: 'Methodology', href: '#methodology' },
];

export default async function DashboardPage() {
  const { weeklyFlows, observedThrough, stats, chainBreakdown: chainRows, topHolders,
    competitorBenchmark, supply, totalTvlDataSource: tvlSource, flowStatus,
    snapshotId, finalizedBlock, freshness } = await operations();
  const flowsAsOf = observedThrough ?? '';
  // formatPercent keeps one decimal of a percent: anything that rounds to 0.0% is flat.
  const trend = stats.volumeTrend === null ? null : Math.round(stats.volumeTrend * 1000) / 1000;
  const prefix = flowStatus === 'cached' ? '~' : '';
  const period = stats.from && stats.throughWeek
    ? 'Four closed weeks from ' + formatWeek(stats.from) + ' through the week of ' + formatWeek(stats.throughWeek)
    : 'Incomplete four-week window';
  return (
    <PageShell brand={{ label: 'Ondo operations', href: '/' }} links={NAV_LINKS}>
      <section className="space-y-4 pt-10 md:pt-16">
        <h1 className="max-w-[880px] text-[32px] font-semibold leading-[1.15] tracking-[-1.28px] text-[color:var(--ink)] md:text-[48px] md:leading-[48px] md:tracking-[-2.4px]">
          Ondo supply and InstantManager activity
        </h1>
        <p className="max-w-[640px] text-lg text-[color:var(--body)]">
          Track OUSG and USDY balances and instant subscriptions and redemptions. Wallets can pool assets for many owners.
        </p>
        <p className="text-sm text-[color:var(--mute)]">
          {period}. {freshness.flows.cachedRows} stored rows out of {freshness.flows.rows}. Newer activity is provisional.{' '}
          {finalizedBlock ? 'Finalized through block ' + finalizedBlock.toLocaleString('en-US') + '.' : 'Live block unavailable.'}
        </p>
        <p className="text-sm"><a className="study-link" href="/research/index.html">Read the historical issuance study →</a>
        </p>
      </section>

      <div className="space-y-6">
        {/* KPI row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label={supply.complete ? "Total TVL" : "Reported subtotal"}
            value={supply.subtotal === null ? "Unavailable" : formatUsdCompact(supply.subtotal)}
            dataSource={tvlSource}
            asOf={freshness.chains.oldest ?? undefined}
            subValue={`${supply.observed} of ${supply.expected} token-chain readings`}
          />
          <MetricCard
            label="4-week volume"
            value={stats.volumeUsd === null ? "Unavailable" : formatUsdCompact(stats.volumeUsd)}
            dataSource={flowStatus}
            asOf={freshness.flows.oldest ?? undefined}
            trend={
              trend === null
                ? undefined
                : {
                    direction: trend > 0 ? 'up' : trend < 0 ? 'down' : 'flat',
                    label: `${trend > 0 ? '+' : ''}${formatPercent(trend === 0 ? 0 : trend)} vs prior 4w`,
                  }
            }
          />
          <MetricCard
            label="4-week net flow"
            value={stats.netFlowUsd === null ? "Unavailable" : `${stats.netFlowUsd > 0 ? '+' : ''}${formatUsdCompact(stats.netFlowUsd)}`}
            dataSource={flowStatus}
            asOf={freshness.flows.oldest ?? undefined}
            subValue={flowsAsOf ? `as of ${formatWeek(flowsAsOf)}` : undefined}
          />
          <MetricCard
            label="Mean event size"
            value={stats.avgEventSizeUsd === null ? 'n/a' : formatUsdCompact(stats.avgEventSizeUsd)}
            dataSource={flowStatus}
            asOf={freshness.flows.oldest ?? undefined}
            subValue={stats.eventCount === null ? undefined : `${formatNumberCompact(stats.eventCount)} events`}
          />
        </div>

        {/* Top holders + Chain — 2-column */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3">
            <TopHoldersChart data={topHolders} />
          </div>
          <div className="lg:col-span-2">
            {supply.complete ? <ChainBreakdown data={chainRows} /> : <p>Shares unavailable. Missing observations: {supply.missing.join(", ")}</p>}
          </div>
        </div>

        {/* Heatmap — full width hero */}
        <LiquidityHeatmap data={chainRows} />

        {/* Weekly flows, last 12 weeks per token — full width */}
        <section className="rounded-[8px] border border-[color:var(--hairline)] bg-[var(--canvas)] p-5 shadow-[var(--elevation)]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold tracking-[-0.32px] text-[color:var(--ink)]">
                Weekly instant mint and redeem
              </h3>
              <p className="mt-1 text-sm text-[color:var(--mute)]">
                Last 12 weeks{flowsAsOf ? `, as of ${formatWeek(flowsAsOf)}` : ''}.{' '}
                <Link href="/flows" className="text-[color:var(--link)] underline">
                  Full history
                </Link>
              </p>
            </div>
            <DataSourceBadge source={combinedSource(weeklyFlows)} asOf={freshness.flows.oldest ?? undefined} />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {(['OUSG', 'USDY'] as const).map((token) => {
              const series = weeklySeries(weeklyFlows, token).slice(-12);
              return (
                <div key={token}>
                  <p className="mb-2 text-sm font-medium text-[color:var(--ink)]">{token}</p>
                  <FlowCharts
                    token={token}
                    data={series}
                    asOf={series[series.length - 1]?.asOf ?? ''}
                    prefix={prefix}
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* Benchmark — full width */}
        <CompetitiveBenchmark data={competitorBenchmark} />

        <details className="text-sm"><summary className="cursor-pointer">Observation dates and snapshot ID</summary>
          <p className="my-2">Match <code>{snapshotId}</code> with the metrics API to compare the same observations. Times are UTC.</p>
          {Object.entries(freshness).map(([name, v]) => <p key={name} className="break-words">{name} · {v.rows ? v.oldest + " to " + v.latest : "Unavailable"} · {v.cachedRows} stored of {v.rows}</p>)}
        </details>
        <MethodologyDrawer />
      </div>

      <footer className="border-t border-[color:var(--hairline)] py-8 text-sm text-[color:var(--mute)]">
        Ondo operations, open source portfolio project. Source on{' '}
        <a href="https://github.com/RahilBhavan/Ondo" className="text-[color:var(--link)] underline">
          GitHub
        </a>
        .
      </footer>
    </PageShell>
  );
}

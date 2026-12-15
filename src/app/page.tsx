import Link from 'next/link';
import { formatUsdCompact, formatNumberCompact, formatPercent } from '@/lib/format';
import { getWeeklyFlows } from '@/lib/weeklyFlows';
import { formatWeek, fourWeekStats } from '@/lib/flowStats';
import { getChainTVL, SUPPLY_SOURCES, toLiquidityCells } from '@/lib/chainSupply';
import { combinedSource } from '@/lib/dataSource';
import { TopHoldersChart } from '@/components/dashboard/TopHoldersChart';
import { FlowComparison } from '@/components/flows/FlowsExplorer';
import { LiquidityHeatmap } from '@/components/dashboard/LiquidityHeatmap';
import { CompetitiveBenchmark } from '@/components/dashboard/CompetitiveBenchmark';
import { getBenchmark, withOnchainOndo } from '@/lib/benchmark';
import { ChainBreakdown } from '@/components/dashboard/ChainBreakdown';
import { MethodologyDrawer } from '@/components/dashboard/MethodologyDrawer';
import { PageShell } from '@/components/ui/PageShell';
import { getTopHolders } from '@/lib/topHolders';
import type { ChainTVL } from '@/lib/types';

export const revalidate = 3600;

const RESEARCH = [
  { label: 'Issuance explorer', href: '/issuance', detail: 'Compare six assets on Ethereum and export weekly flows.' },
  { label: 'USDPT reserves', href: '/usdpt', detail: 'Check Solana supply and Anchorage reserve reports.' },
];

function TokenBalances({ rows }: { rows: ChainTVL[] }) {
  if (!rows.length) return <p>On-chain balances are unavailable. No earlier readings are stored.</p>;

  const chains = new Set(rows.map((row) => row.chain)).size;
  const total = rows.reduce((sum, row) => sum + row.tvlUsd, 0);
  const source = combinedSource(rows);
  const dates = rows.map((row) => row.asOf.slice(0, 10)).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const missing = SUPPLY_SOURCES.length - rows.length;
  return (
    <section aria-labelledby="tvl-title">
      <h2 id="tvl-title" className="font-semibold">
        {missing > 0 ? 'Reported value' : 'Total value locked'} across {chains} {chains === 1 ? 'chain' : 'chains'}
      </h2>
      <p className="my-3 font-display text-[clamp(3.5rem,7vw,6.5rem)] leading-none font-black tracking-[-0.05em] text-[var(--ink)]">
        {source !== 'live' && '~'}{formatUsdCompact(total)}
      </p>
      <dl className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 gap-y-2 tabular-nums text-[var(--ink)] sm:gap-x-5">
        {(['OUSG', 'USDY'] as const).map((token) => {
          const assets = rows.filter((row) => row.token === token);
          const amount = assets.reduce((sum, row) => sum + row.tvlUsd, 0);
          const share = total > 0 ? amount / total : 0;
          return (
            <div key={token} className="col-span-full grid grid-cols-subgrid items-center">
              <dt className="font-semibold">{token}</dt>
              <dd aria-hidden className="h-5">
                <div
                  className={token === 'OUSG' ? 'h-full bg-[var(--ink)]' : 'h-full bg-[var(--citrus)] ring-1 ring-[var(--ink)] ring-inset'}
                  style={{ width: `${share * 100}%` }}
                />
              </dd>
              <dd className="text-right font-semibold">
                {assets.length ? `${combinedSource(assets) !== 'live' ? '~' : ''}${formatUsdCompact(amount)}` : 'N/A'}
              </dd>
              <dd className="text-right text-sm">{assets.length && total > 0 ? formatPercent(share) : '—'}</dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-4 text-sm text-[var(--mute)]">
        On-chain supply × OndoOracle price · {source === 'cached' ? 'Last good' : source === 'estimated' ? 'Mixed readings' : 'Read'}{' '}
        {formatWeek(first)}{first !== last && ` – ${formatWeek(last)}`}
        {missing > 0 && ` · ${missing} of ${SUPPLY_SOURCES.length} balances unavailable`}
      </p>
    </section>
  );
}

function InstantFlows({ flows }: { flows: Awaited<ReturnType<typeof getWeeklyFlows>> }) {
  const asOf = flows.rows.reduce((max, r) => (r.asOf > max ? r.asOf : max), '');
  const stats = fourWeekStats(flows.rows);
  const trend = stats.volumeTrend === null ? null : Math.round(stats.volumeTrend * 1000) / 1000;
  const prefix = flows.dataSource === 'cached' ? '~' : '';
  const metrics = [
    ['Mint + redeem volume', formatUsdCompact(stats.volumeUsd)],
    ['Net flow', `${stats.netFlowUsd > 0 ? '+' : ''}${formatUsdCompact(stats.netFlowUsd)}`],
    ['Events', formatNumberCompact(stats.txCount)],
    ['Average per event', stats.avgTxSizeUsd === null ? null : formatUsdCompact(stats.avgTxSizeUsd)],
  ];
  return (
    <section className="space-y-5 border-t border-[var(--ink)] pt-5" aria-labelledby="flows-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="flows-title" className="font-display text-3xl font-black tracking-tight text-[var(--ink)] md:text-4xl">
          Instant flows on Ethereum
        </h2>
        <Link href="/flows" className="font-semibold underline underline-offset-4 hover:text-[var(--link)]">
          Full history and tables <span aria-hidden>→</span>
        </Link>
      </div>
      {asOf ? (
        <>
          <p className="text-sm text-[var(--mute)]">
            Last four complete weeks · Blockscout {prefix ? 'last good reading' : 'as of'} {formatWeek(asOf)}
          </p>
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {metrics.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm">{label}</dt>
                <dd className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums sm:text-3xl">
                  {value === null ? 'N/A' : prefix + value}
                </dd>
              </div>
            ))}
          </dl>
          {trend !== null && (
            <p className="text-sm">
              Volume {prefix}{trend > 0 && '+'}{formatPercent(trend || 0)} vs. the previous four weeks
            </p>
          )}
          <FlowComparison rows={flows.rows} dataSource={flows.dataSource} />
        </>
      ) : (
        <p>Weekly event logs are unavailable. No earlier readings are stored.</p>
      )}
    </section>
  );
}

export default async function DashboardPage() {
  const [flows, chainRows, topHolders, benchmark] = await Promise.all([
    getWeeklyFlows(), getChainTVL(), getTopHolders(), getBenchmark(),
  ]);

  return (
    <PageShell brand={{ label: 'Ondo', href: '/' }} links={[{ label: 'Methodology', href: '#methodology' }]}>
      <header className="space-y-6 pt-8 md:pt-12">
        <h1 className="font-display text-[clamp(2.5rem,5.5vw,5rem)] leading-[1.02] font-black tracking-[-0.045em] text-balance text-[var(--ink)]">
          Ondo holdings and flows
        </h1>
        <div className="grid items-start gap-7 border-t border-[var(--ink)] pt-6 md:grid-cols-[1.5fr_1fr] md:gap-12 lg:gap-20">
          <TokenBalances rows={chainRows} />
          <nav aria-label="Related research" className="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
            {RESEARCH.map(({ label, href, detail }) => (
              <Link key={href} href={href} className="group block py-4 text-[var(--body)]">
                <span className="flex items-center justify-between gap-3 font-display text-xl font-extrabold tracking-tight text-[var(--ink)] group-hover:underline group-hover:underline-offset-4 md:text-2xl">
                  {label}
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center bg-[var(--citrus)] text-[var(--ink)] group-hover:bg-[var(--ink)] group-hover:text-[var(--citrus)]">→</span>
                </span>
                <span className="mt-1 block text-[17px] leading-snug">{detail}</span>
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3"><TopHoldersChart data={topHolders.rows} /></div>
        <div className="min-w-0 lg:col-span-2"><ChainBreakdown data={chainRows} /></div>
      </div>
      <LiquidityHeatmap data={toLiquidityCells(chainRows)} />
      <InstantFlows flows={flows} />
      <CompetitiveBenchmark data={withOnchainOndo(benchmark.rows, chainRows)} />
      <MethodologyDrawer />
    </PageShell>
  );
}

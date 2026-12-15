'use client';

import { useMemo, useState } from 'react';
import type { DataSource, WeeklyFlow } from '@/lib/types';
import { formatPercent, formatUsd, formatUsdCompact } from '@/lib/format';
import { formatWeek, growth12w, isCompleteWeek, weeklySeries } from '@/lib/flowStats';
import { FlowCharts } from './FlowCharts';

const RANGES = [
  { label: '12W', weeks: 12 },
  { label: '52W', weeks: 52 },
  { label: 'All', weeks: Infinity },
];

const TOKENS = ['OUSG', 'USDY'] as const;

interface FlowsExplorerProps {
  rows: WeeklyFlow[];
  dataSource: DataSource;
}

export function FlowsExplorer(props: FlowsExplorerProps) {
  const [weeks, setWeeks] = useState(52);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Chart time range" className="inline-flex border border-[var(--ink)]">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              aria-pressed={weeks === r.weeks}
              onClick={() => setWeeks(r.weeks)}
              className="min-h-11 min-w-16 cursor-pointer px-3 text-base font-semibold text-[var(--ink)] hover:bg-[var(--hairline)] aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--citrus)] focus-visible:z-10 focus-visible:outline-[var(--ink)]"
            >
              {r.label}
            </button>
          ))}
        </div>
        <nav aria-label="Jump to token" className="flex gap-5 font-semibold">
          {TOKENS.map((token) => (
            <a key={token} href={`#${token}`} className="py-2 underline underline-offset-4 hover:text-[var(--link)]">
              {token} <span aria-hidden>↓</span>
            </a>
          ))}
        </nav>
      </div>
      <FlowComparison {...props} weeks={weeks} />
    </>
  );
}

// Both routes use the same zero baseline and volume/wallet scales across tokens.
// The overview has a fixed twelve-week chart. The explorer adds all-history controls.
export function FlowComparison({ rows, dataSource, weeks }: FlowsExplorerProps & { weeks?: number }) {
  const overview = weeks === undefined;
  const prefix = dataSource === 'cached' ? '~' : '';
  const series = useMemo(() => TOKENS.map((token) => weeklySeries(rows, token)), [rows]);
  const windows = series.map((all) => all.slice(-(weeks ?? 12)));
  const visible = windows.flat();
  const limits = {
    mint: Math.max(1, ...visible.map((row) => row.mintVolumeUsd)),
    redeem: Math.max(1, ...visible.map((row) => row.redeemVolumeUsd)),
    wallets: Math.max(1, ...visible.map((row) => row.uniqueWallets)),
  };

  return (
    <div className={overview ? 'grid gap-8 lg:grid-cols-2' : 'space-y-12'}>
      {TOKENS.map((token, index) => {
        const data = windows[index];
        const asOf = data.at(-1)?.asOf ?? '';
        const lastComplete = data.findLast((row) => isCompleteWeek(row.week, asOf));
        const hasEvents = data.some((row) => row.mintCount + row.redeemCount > 0);
        const growth = growth12w(series[index], asOf);
        const Heading = overview ? 'h3' : 'h2';

        return (
          <section key={token} id={token} aria-labelledby={`${token}-heading`} className="min-w-0 scroll-mt-20 border-t border-[var(--ink)] pt-5">
            <div className={overview ? 'space-y-4' : 'grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12'}>
              <div>
                <Heading id={`${token}-heading`} className="font-display text-3xl font-black tracking-tight text-[var(--ink)]">
                  {token}
                </Heading>
                {!overview && hasEvents && lastComplete && (
                  <>
                    <p className="mt-3 text-sm text-[var(--mute)]">Last complete week<br />Starting {formatWeek(lastComplete.week)}</p>
                    <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-[var(--hairline)]">
                      <Figure label="Mint" value={prefix + formatUsdCompact(lastComplete.mintVolumeUsd)} />
                      <Figure label="Redeem" value={prefix + formatUsdCompact(lastComplete.redeemVolumeUsd)} />
                      <Figure label="Net flow" value={prefix + (lastComplete.netFlowUsd > 0 ? '+' : '') + formatUsdCompact(lastComplete.netFlowUsd)} />
                      <Figure label="Wallets" value={prefix + lastComplete.uniqueWallets} />
                    </dl>
                    {growth !== null && (
                      <p className="mt-4 text-sm">
                        Mint + redeem volume <strong>{prefix}{growth > 0 && '+'}{formatPercent(growth)}</strong> over the last 12 complete weeks vs. the previous 12.
                      </p>
                    )}
                  </>
                )}
              </div>
              {!hasEvents ? (
                <p>{data.length ? 'No instant mints or redemptions in this range.' : 'No event history available.'}</p>
              ) : (
                <div className="min-w-0">
                  <p aria-live="polite" className="mb-3 text-sm text-[var(--mute)]">
                    {formatWeek(data[0].week)} – {formatWeek(asOf)} · {data.length} {data.length === 1 ? 'week' : 'weeks'}
                    {!isCompleteWeek(data[data.length - 1].week, asOf) && ', final week partial'}
                  </p>
                  <FlowCharts token={token} data={data} asOf={asOf} prefix={prefix} limits={limits} />
                </div>
              )}
            </div>
            {hasEvents && <FlowTable data={data} token={token} asOf={asOf} prefix={prefix} />}
          </section>
        );
      })}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="lg:flex lg:flex-wrap lg:items-baseline lg:justify-between lg:gap-1 lg:py-3">
      <dt className="text-sm text-[var(--mute)]">{label}</dt>
      <dd className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums">{value}</dd>
    </div>
  );
}

function FlowTable({ data, token, asOf, prefix }: { data: WeeklyFlow[]; token: string; asOf: string; prefix: string }) {
  return (
    <details className="mt-5 border-y border-[var(--hairline)]">
      <summary className="cursor-pointer py-3 font-semibold text-[var(--ink)] hover:underline">
        View {token} as a table
      </summary>
      <div role="region" aria-label={`${token} weekly data`} tabIndex={0} className="max-h-[28rem] overflow-auto">
        <table className="w-full text-right text-sm whitespace-nowrap tabular-nums [&_td]:p-3 [&_th]:p-3">
          <caption className="sr-only">Weekly {token} volume in USD, event counts and distinct wallets</caption>
          <thead className="sticky top-0 z-10 bg-[var(--ink)] text-[var(--paper)]">
            <tr>
              <th scope="col" className="sticky left-0 bg-[var(--ink)] text-left">Week</th>
              {['Mint', 'Redeem', 'Net flow', 'Mints', 'Redeems', 'Wallets'].map((h) => <th key={h} scope="col">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((row) => (
              <tr key={row.week} className="border-t border-[var(--hairline)]">
                <th scope="row" className="sticky left-0 bg-[var(--canvas-soft)] text-left font-normal">
                  {row.week}
                  {!isCompleteWeek(row.week, asOf) && <span className="block text-[var(--mute)]">Partial</span>}
                </th>
                <td>{prefix}{formatUsd(row.mintVolumeUsd)}</td>
                <td>{prefix}{formatUsd(row.redeemVolumeUsd)}</td>
                <td>{prefix}{formatUsd(row.netFlowUsd)}</td>
                <td>{prefix}{row.mintCount}</td>
                <td>{prefix}{row.redeemCount}</td>
                <td>{prefix}{row.uniqueWallets}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

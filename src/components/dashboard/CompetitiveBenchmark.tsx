'use client';

import type { CompetitorMetric } from '@/lib/types';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { formatUsdCompact } from '@/lib/format';

interface CompetitiveBenchmarkProps {
  data: CompetitorMetric[];
}

export function CompetitiveBenchmark({ data }: CompetitiveBenchmarkProps) {
  const comparable = data.length > 1 && new Set(data.map(r => r.asOf.slice(0,10))).size === 1 && data.every(r => r.dataSource !== 'estimated');
  const sorted = [...data].sort((a,b) => comparable ? b.tvlUsd-a.tvlUsd : a.protocolName.localeCompare(b.protocolName));
  const maxTvl = Math.max(1,...data.map(r=>r.tvlUsd));
  // withOnchainOndo (src/lib/benchmark.ts) replaces the DefiLlama source on the Ondo row.
  const ondoOnchain = data.some((r) => r.protocol === 'nexus' && !r.source.includes('defillama.com'));

  return (
    <div className="rounded-[8px] border border-[color:var(--hairline)] bg-[var(--canvas)] p-5 shadow-[var(--elevation)]">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold tracking-[-0.32px] text-[color:var(--ink)]">
            Competitive benchmark
          </h3>
          <p className="text-sm text-[color:var(--mute)] mt-1">
            {comparable ? 'Same-day observations' : 'Different observation dates. Listed alphabetically. Compare definitions before comparing amounts.'}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Product balances and dates">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[color:var(--hairline)]">
              <th className="text-left text-[color:var(--mute)] font-medium pb-2 pr-4">Protocol</th>
              <th className="text-right text-[color:var(--mute)] font-medium pb-2 pr-4">TVL</th>
              <th className="text-center text-[color:var(--mute)] font-medium pb-2 pr-4">Chains</th>
              <th className="text-left text-[color:var(--mute)] font-medium pb-2 pr-4">Redemption</th>
              <th className="text-center text-[color:var(--mute)] font-medium pb-2">Source</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const barWidth = (row.tvlUsd / maxTvl) * 100;
              const isNexus = row.protocol === 'nexus';
              const isCached = row.dataSource === 'cached';

              return (
                <tr
                  key={row.protocol}
                  className={`border-b border-[color:var(--hairline)] last:border-b-0 ${isNexus ? 'bg-[var(--canvas-soft)]' : ''}`}
                >
                  <td className="py-3 pr-4">
                    <span className={`${isNexus ? 'text-[color:var(--ink)] font-semibold' : 'text-[color:var(--body)]'}`}>
                      {row.protocolName}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {comparable && <div className="w-16 h-1.5 bg-[var(--hairline)] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--link)]"
                          style={{ width: `${barWidth}%`, opacity: isNexus ? 1 : 0.5 }}
                        />
                      </div>}
                      <span className="font-mono text-[13px] tabular-nums text-[color:var(--ink)] w-16 text-right">
                        {isCached ? '~' : ''}{formatUsdCompact(row.tvlUsd)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-center tabular-nums text-[color:var(--body)]">
                    <Cited href={row.chainSource}>{row.chainCount ?? 'Not disclosed'}</Cited>
                  </td>
                  <td className="py-3 pr-4 text-[color:var(--body)]">
                    <Cited href={row.redemptionSource}>{row.redemptionSpeed}</Cited>
                  </td>
                  <td className="py-3 text-center">
                    <a href={row.source} title={`TVL: ${row.source}`}>
                      <DataSourceBadge source={row.dataSource} asOf={row.asOf} />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-[color:var(--mute)] mt-3">
        {ondoOnchain
          ? 'Ondo TVL is on-chain supply × oracle price, same as Total TVL; others from DefiLlama'
          : 'TVL from DefiLlama'}{' '}
        with dates shown on each row. Chain counts and redemption terms link to the issuer&apos;s docs.
      </p>
    </div>
  );
}

function Cited({ href, children }: { href?: string; children: React.ReactNode }) {
  if (!href) return <>{children}</>;
  return (
    <a href={href} className="hover:underline decoration-[color:var(--hairline)] underline-offset-2">
      {children}
    </a>
  );
}

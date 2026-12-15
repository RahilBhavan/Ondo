import type { CompetitorMetric } from '@/lib/types';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { formatUsdCompact, formatDate } from '@/lib/format';

interface CompetitiveBenchmarkProps {
  data: CompetitorMetric[];
}

export function CompetitiveBenchmark({ data }: CompetitiveBenchmarkProps) {
  const sorted = [...data].sort((a, b) => b.tvlUsd - a.tvlUsd);
  const maxTvl = sorted[0]?.tvlUsd || 1;
  // withOnchainOndo (src/lib/benchmark.ts) replaces the DefiLlama source on the Ondo row.
  const ondoOnchain = data.some((r) => r.protocol === 'nexus' && !r.source.includes('defillama.com'));

  return (
    <section aria-labelledby="treasury-products" className="min-w-0 border-t border-[color:var(--hairline)] pt-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 id="treasury-products" className="font-display text-2xl font-extrabold tracking-tight text-[color:var(--ink)]">
            Treasury product comparison
          </h2>
        </div>
      </div>

      <div role="region" aria-label="Treasury product comparison table" tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead>
            <tr className="border-b border-[color:var(--hairline)]">
              <th className="text-left text-[color:var(--mute)] font-medium pb-2 pr-4">Protocol</th>
              <th className="text-right text-[color:var(--mute)] font-medium pb-2 pr-4">Reported value</th>
              <th className="text-center text-[color:var(--mute)] font-medium pb-2 pr-4">Issuer-listed chains</th>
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
                      <div aria-hidden="true" className="hidden h-1.5 w-20 overflow-hidden bg-[var(--hairline)] md:block">
                        <div
                          className={`h-full ${isNexus ? 'bg-[var(--series-mint)]' : 'bg-[var(--series-redeem)]'}`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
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
                    <a href={row.source} title={`Value source: ${row.source}`}>
                      <DataSourceBadge source={row.dataSource} />
                      <span className="block text-[11px] text-[color:var(--mute)]">{formatDate(row.asOf)}</span>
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
          ? 'Ondo uses tracked supply × oracle price. BUIDL uses DefiLlama’s circulating USD value'
          : 'BUIDL uses DefiLlama’s circulating USD value'}. Issuer documents supply chain counts and redemption terms.
      </p>
    </section>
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

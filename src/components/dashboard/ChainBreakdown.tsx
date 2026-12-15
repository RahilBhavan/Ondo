import type { ChainTVL } from '@/lib/types';
import { cachedAsOf, combinedSource } from '@/lib/dataSource';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { formatUsdCompact, formatPercent } from '@/lib/format';

export function ChainBreakdown({ data }: { data: ChainTVL[] }) {
  const byChain = new Map<ChainTVL['chain'], { amount: number; cached: boolean }>();
  for (const row of data) {
    const chain = byChain.get(row.chain) ?? { amount: 0, cached: false };
    chain.amount += row.tvlUsd;
    chain.cached ||= row.dataSource === 'cached';
    byChain.set(row.chain, chain);
  }
  const sorted = [...byChain].sort((a, b) => b[1].amount - a[1].amount);
  const total = sorted.reduce((sum, [, chain]) => sum + chain.amount, 0);

  return (
    <section aria-labelledby="chain-breakdown" className="min-w-0 border-t border-[color:var(--hairline)] pt-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="chain-breakdown" className="font-display text-2xl font-extrabold tracking-tight">Value by chain</h2>
        {data.length > 0 && <DataSourceBadge source={combinedSource(data)} asOf={cachedAsOf(data)} />}
      </div>
      {sorted.length === 0 ? <p>No chain readings are available.</p> : (
        <ol className="space-y-3">
          {sorted.map(([chain, { amount, cached }], rank) => {
            const share = total ? amount / total : 0;
            const label = chain === 'bnb' ? 'BNB' : chain === 'xrp-ledger' ? 'XRP Ledger' : chain;
            return (
              <li key={chain} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 gap-y-1.5 text-sm sm:gap-x-3">
                <span className="font-semibold capitalize text-[color:var(--ink)]">{label}</span>
                <span className="tabular-nums text-[color:var(--mute)]">{share > 0 && share < 0.001 ? '<0.1%' : formatPercent(share)}</span>
                <span className="min-w-16 text-right tabular-nums">{formatUsdCompact(amount)}{cached && '*'}</span>
                <span aria-hidden="true" className="col-span-3 block h-1.5 border-l border-[color:var(--ink)] bg-[var(--hairline)]">
                  <span className={`block h-full ${rank === 0 ? 'bg-[var(--series-mint)]' : 'bg-[var(--series-redeem)]'}`} style={{ width: `${share * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {sorted.some(([, row]) => row.cached) && <p className="mt-3 text-sm text-[color:var(--mute)]">* Includes a cached reading.</p>}
    </section>
  );
}

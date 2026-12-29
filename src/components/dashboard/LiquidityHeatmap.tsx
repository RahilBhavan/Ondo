import type { ChainTVL } from '@/lib/types';
import { SUPPLY_SOURCES } from '@/lib/chainSupply';
import { formatUsdCompact } from '@/lib/format';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';

export function LiquidityHeatmap({data}: {data: ChainTVL[]}) {
  const chains = Array.from(new Set(SUPPLY_SOURCES.map(s => s.chain))).sort();
  return <section className="border-y border-[var(--hairline)] py-6">
    <h2 className="text-xl font-semibold">Outstanding value by chain</h2>
    <p className="my-3 text-sm">Token supply at the Ethereum oracle price. This does not measure trading depth or available redemption cash.</p>
    <div role="region" aria-label="Token balances, sources and observation dates" tabIndex={0} className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead><tr><th scope="col">Chain</th><th scope="col">OUSG</th><th scope="col">USDY</th></tr></thead>
        <tbody>{chains.map(chain => <tr key={chain} className="border-t border-[var(--hairline)]">
          <th scope="row" className="pr-3 capitalize">{chain}</th>
          {(['OUSG','USDY'] as const).map(token => {
            const r = data.find(v => v.token === token && v.chain === chain);
            const supported = SUPPLY_SOURCES.some(s => s.token === token && s.chain === chain);
            return <td className="py-2 pr-3" key={token}>{r ? <>
              <a className="underline font-mono mr-2" href={r.source}>{formatUsdCompact(r.tvlUsd)}</a>
              <DataSourceBadge source={r.dataSource} asOf={r.asOf} />
              <details><summary className="cursor-pointer">Valuation time</summary>
              <span className="break-all">Supply read {r.asOf} · Price read {r.priceAsOf ?? 'unknown'}</span></details>
            </> : supported ? 'Missing' : 'Outside coverage'}</td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

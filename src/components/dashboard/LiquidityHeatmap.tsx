import type { LiquidityCell } from '@/lib/types';
import { formatDate, formatUsdCompact } from '@/lib/format';

const CHAINS = [
  ['ethereum', 'Ethereum'], ['mantle', 'Mantle'], ['arbitrum', 'Arbitrum'], ['polygon', 'Polygon'],
  ['solana', 'Solana'], ['sui', 'Sui'], ['aptos', 'Aptos'], ['noble', 'Noble'], ['stellar', 'Stellar'],
  ['plume', 'Plume'], ['sei', 'Sei'], ['bnb', 'BNB'], ['xrp-ledger', 'XRP Ledger'],
] as const;

export function LiquidityHeatmap({ data }: { data: LiquidityCell[] }) {
  const assets = [...new Set(data.map((cell) => cell.issuer))].sort();
  const byAssetAndChain = new Map(data.map((cell) => [`${cell.issuer}:${cell.chain}`, cell]));
  const max = Math.max(1, ...data.map((cell) => cell.tvlUsd));

  return (
    <section aria-labelledby="token-by-chain" className="min-w-0 space-y-4 border-t border-[color:var(--hairline)] pt-5">
      <header>
        <h2 id="token-by-chain" className="font-display text-2xl font-extrabold tracking-tight">Token supply value by chain</h2>
        <p className="mt-2 max-w-prose text-sm text-[color:var(--mute)]">
          USD value uses the Ondo Oracle price. Darker cells show larger balances. A dash indicates an unavailable or untracked reading.
        </p>
      </header>
      {assets.length === 0 ? <p>No supply readings are available.</p> : (
        <div role="region" aria-label="Token supply by chain table" tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-[62rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[color:var(--ink)]">
                <th scope="col" className="sticky left-0 bg-[var(--paper)] py-2 pr-4 text-left">Token</th>
                {CHAINS.map(([id, label]) => <th key={id} scope="col" className="min-w-[4.4rem] px-2 py-2 text-right font-semibold">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset} className="border-b border-[color:var(--hairline)]">
                  <th scope="row" className="sticky left-0 bg-[var(--paper)] py-3 pr-4 text-left">{asset}</th>
                  {CHAINS.map(([chain]) => {
                    const cell = byAssetAndChain.get(`${asset}:${chain}`);
                    const strength = cell ? Math.round((cell.tvlUsd / max) * 29) : 0;
                    const value = cell?.tvlUsd === 0 ? '$0' : cell ? formatUsdCompact(cell.tvlUsd) : '—';
                    return (
                      <td key={chain} className="whitespace-nowrap border-l border-[color:var(--paper)] px-2 py-3 text-right tabular-nums text-[color:var(--ink)]"
                        style={{ backgroundColor: `color-mix(in srgb, var(--series-mint) ${strength}%, var(--paper))` }}
                        title={cell ? `${value} · ${formatDate(cell.asOf)} · ${cell.dataSource}` : 'No reading'}>
                        {value}
                        {cell?.dataSource === 'cached' && <><span aria-hidden="true">*</span><span className="sr-only"> cached reading</span></>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.some((cell) => cell.dataSource === 'cached') && <p className="text-sm text-[color:var(--mute)]">* Cached reading.</p>}
    </section>
  );
}

import type { HolderChain, HolderMetric } from '@/lib/types';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { formatUsdCompact, formatNumberCompact, formatDate } from '@/lib/format';

interface TopHoldersChartProps {
  data: HolderMetric[];
}

const GROUPS: { chain: HolderChain; token: HolderMetric['token']; label: string }[] = [
  { chain: 'ethereum', token: 'USDY', label: 'USDY on Ethereum' },
  { chain: 'ethereum', token: 'OUSG', label: 'OUSG on Ethereum' },
  { chain: 'stellar', token: 'USDY', label: 'USDY on Stellar' },
];

const accountUrl = (row: HolderMetric) =>
  row.chain === 'stellar'
    ? `https://stellar.expert/explorer/public/account/${row.address}`
    : `https://etherscan.io/address/${row.address}`;

export function TopHoldersChart({ data }: TopHoldersChartProps) {
  return (
    <section aria-labelledby="holder-balances" className="min-w-0 border-t border-[color:var(--hairline)] pt-5">
      <div className="mb-4">
        <h2 id="holder-balances" className="font-display text-2xl font-extrabold tracking-tight text-[color:var(--ink)]">
          Top holders
        </h2>
        <p className="text-sm text-[color:var(--mute)] mt-1">
          Largest reported balances on Ethereum and Stellar. Rows link to the holder address.
        </p>
      </div>

      <div role="region" aria-label="Holder balance tables" tabIndex={0} className="max-h-[32.5rem] space-y-6 overflow-auto">
        {data.length === 0 && (
          <p className="text-sm text-[color:var(--body)]">
            Unavailable: the holder sources did not respond and no last good value is stored.
          </p>
        )}
        {GROUPS.map(({ chain, token, label }) => {
          const rows = data.filter((d) => d.token === token && d.chain === chain).sort((a, b) => b.balance - a.balance);
          if (!rows.length) return null;
          const total = rows.reduce((sum, d) => sum + d.tvlUsd, 0);
          return (
            <table key={label} className="w-full min-w-[21rem] table-fixed text-sm">
              <caption className="mb-2 text-left font-semibold text-[color:var(--ink)]">
                {label} <span className="font-normal text-[color:var(--mute)]">· {formatUsdCompact(total)} across {rows.length}</span>
              </caption>
              <thead>
                <tr className="border-b border-[color:var(--hairline)]">
                  <th scope="col" className="w-[34%] pb-2 pr-2 text-left font-semibold text-[color:var(--mute)]">Holder</th>
                  <th className="text-right text-[color:var(--mute)] font-medium pb-2 pr-2">Balance</th>
                  <th className="text-right text-[color:var(--mute)] font-medium pb-2 pr-2">Value</th>
                  <th className="text-center text-[color:var(--mute)] font-medium pb-2">Source</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const prefix = row.dataSource === 'cached' ? '~' : '';
                  return (
                    <tr key={row.address} className="border-b border-[color:var(--hairline)] last:border-b-0">
                      <td className="py-2 pr-2">
                        <a
                          href={accountUrl(row)}
                          className="block max-w-[240px] truncate text-[color:var(--body)] hover:underline"
                          title={`${row.name} (${row.address})`}
                        >
                          {row.name}
                        </a>
                      </td>
                      <td className="py-2 pr-2 text-right tabular-nums text-[color:var(--body)]" title={row.balance.toLocaleString('en-US')}>
                        {prefix}{formatNumberCompact(row.balance)}
                      </td>
                      <td className="py-2 pr-2 text-right tabular-nums text-[color:var(--ink)]">
                        {prefix}{formatUsdCompact(row.tvlUsd)}
                      </td>
                      <td className="py-2 text-center">
                        <DataSourceBadge source={row.dataSource} />
                        <span className="block text-xs text-[color:var(--mute)]">{formatDate(row.asOf)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          );
        })}
      </div>

      <p className="mt-3 text-sm text-[color:var(--mute)]">Balances from Blockscout and stellar.expert. Dollar values use the Ondo Oracle price.</p>
    </section>
  );
}

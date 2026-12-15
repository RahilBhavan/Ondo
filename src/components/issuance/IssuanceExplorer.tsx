import Link from 'next/link';
import { ASSETS } from '@/lib/issuance';
import { explorerParams, WEEK_WINDOWS, type issuanceView } from '@/lib/issuanceExplorer';
import { formatPercent, formatUsd, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';

type View = ReturnType<typeof issuanceView>;

const selectStyle = 'min-h-11 rounded-md border border-[color:var(--mute)] bg-[var(--canvas)] px-3 text-[color:var(--ink)]';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--link)]';

function WeeklyChart({ rows }: { rows: View['rows'] }) {
  const ceiling = Math.max(1, ...rows.map((row) => Math.max(row.mint, row.redeem)));
  const ticks = [...new Set([0, Math.floor((rows.length - 1) / 2), rows.length - 1])];
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-medium text-[color:var(--ink)]">
        Weekly mints above zero, redemptions below
        <span className="ml-2 font-normal text-[color:var(--mute)]">USD</span>
      </figcaption>
      <div aria-hidden="true" className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
        <div className="flex h-52 flex-col justify-between pb-0.5 text-right font-mono text-[11px] text-[color:var(--mute)] sm:text-xs">
          <span>{formatUsdCompact(ceiling)}</span><span>$0</span><span>{formatUsdCompact(-ceiling)}</span>
        </div>
        <div className={`relative flex h-52 items-stretch border-y border-[color:var(--hairline)] ${rows.length > 52 ? 'sm:gap-px' : 'gap-px sm:gap-0.5'}`}>
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-[color:var(--mute)]" />
          {rows.map((row) => (
            <div key={row.week} title={`${formatWeek(row.week)} · Mints ${formatUsd(row.mint)} · Redemptions ${formatUsd(row.redeem)}`} className="grid min-w-0 flex-1 grid-rows-2">
              <div className="self-end bg-[var(--series-mint)]" style={{ height: `${(row.mint / ceiling) * 100}%` }} />
              <div className="self-start bg-[var(--series-redeem)]" style={{ height: `${(row.redeem / ceiling) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="col-start-2 flex justify-between pt-2 text-[11px] text-[color:var(--mute)] sm:text-xs">
          {ticks.map((tick) => <span key={tick}>{formatWeek(rows[tick].week)}</span>)}
        </div>
      </div>
    </figure>
  );
}

export function IssuanceExplorer({ view }: { view: View }) {
  const { filters, rows } = view;
  const bridgeGross = view.bridgeMint + view.bridgeRedeem;
  const rawGross = view.normalizedGross + bridgeGross;
  const bridgeShare = rawGross > 0 ? bridgeGross / rawGross : 0;
  const alternate = explorerParams({ ...filters, includeBridge: !filters.includeBridge });
  const filename = `/api/issuance?${explorerParams(filters)}`;
  return (
    <section id="explorer" aria-labelledby="explorer-heading" className="scroll-mt-6 overflow-hidden rounded-xl border border-[color:var(--hairline)] bg-[var(--canvas)]">
      <div className="space-y-5 px-4 py-5 sm:px-7 sm:py-6">
        <div>
          <h2 id="explorer-heading" className="text-2xl font-semibold tracking-tight text-[color:var(--ink)]">Mint and redemption explorer</h2>
          <p className="mt-1 text-sm text-[color:var(--mute)]">Ethereum contract events grouped by complete UTC weeks.</p>
        </div>
        <form action="/issuance#explorer" method="get" className="flex flex-wrap items-end gap-3 text-sm">
          <div className="flex flex-col gap-1 text-[color:var(--body)]">
            <label htmlFor="issuance-asset">Asset</label>
            <select id="issuance-asset" name="asset" defaultValue={filters.asset} className={`${selectStyle} ${focus}`}>
              {ASSETS.map((asset) => <option key={asset.id} value={asset.id}>{asset.id}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 text-[color:var(--body)]">
            <label htmlFor="issuance-window">Date range</label>
            <select id="issuance-window" name="weeks" defaultValue={filters.weeks} className={`${selectStyle} ${focus}`}>
              {WEEK_WINDOWS.map((window) => <option key={window.id} value={window.id}>{window.label}</option>)}
            </select>
          </div>
          {filters.includeBridge && <input type="hidden" name="bridge" value="include" />}
          <button type="submit" className={`min-h-11 rounded-md bg-[var(--ink)] px-4 font-medium text-[color:var(--canvas)] ${focus}`}>Apply</button>
          <a href={filename} className={`ml-auto inline-flex min-h-11 items-center whitespace-nowrap text-[color:var(--ink)] underline underline-offset-4 ${focus}`}>Download CSV</a>
        </form>
      </div>
      <dl aria-label={`${filters.asset} totals for selected window`} className="grid grid-cols-3 gap-3 border-y border-[color:var(--hairline)] bg-[var(--canvas-soft)] px-4 py-4 sm:px-7 sm:py-5">
        {([['Mints', view.mint], ['Redemptions', view.redeem], ['Net', view.net]] as const).map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-[color:var(--mute)] sm:text-sm">{label}</dt>
            <dd className="text-[clamp(1rem,3.7vw,1.8rem)] font-semibold tracking-tight text-[color:var(--ink)]" title={formatUsd(value)}>
              {formatUsdCompact(value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="space-y-5 px-4 py-5 sm:px-7 sm:py-6">
        {rows.length ? <WeeklyChart rows={rows} /> : <p>No complete weeks in the snapshot for this asset.</p>}
        {filters.asset === 'USDC' && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-l-2 border-[color:var(--series-mint)] pl-3 text-sm">
            <p className="max-w-[44rem] text-[color:var(--body)]">
              Circle CCTP transfers account for {formatUsdCompact(bridgeGross)} ({formatPercent(bridgeShare)}) of unadjusted gross volume in this window.
              The chart {filters.includeBridge ? 'includes' : 'excludes'} these cross-chain mints and burns.
            </p>
            <Link href={`/issuance?${alternate}#explorer`} className={`inline-flex min-h-11 items-center text-[color:var(--ink)] underline underline-offset-4 ${focus}`}>
              {filters.includeBridge ? 'Exclude CCTP transfers' : 'Include CCTP transfers'}
            </Link>
          </div>
        )}
        {rows.length > 0 && (
          <details className="text-sm">
            <summary className={`inline-block cursor-pointer py-2 font-medium text-[color:var(--ink)] ${focus}`}>View weekly values</summary>
            <table className="w-full table-fixed text-left text-xs sm:text-sm">
              <caption className="sr-only">Weekly {filters.asset} flows in US dollars</caption>
              <thead className="border-b border-[color:var(--hairline)]">
                <tr>{['Week of', 'Mints', 'Redemptions', 'Net'].map((label) => <th scope="col" key={label} className="py-2 pr-1 font-medium">{label}</th>)}</tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((row) => (
                  <tr key={row.week} className="border-b border-[color:var(--hairline)]">
                    <th scope="row" className="py-2 pr-1 text-left font-normal">{formatWeek(row.week)}</th>
                    {[row.mint, row.redeem, row.net].map((value, index) =>
                      <td key={index} className="py-2 pr-1 tabular-nums" title={formatUsd(value)}>{formatUsdCompact(value)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </div>
    </section>
  );
}
